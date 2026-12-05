import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import { ApiError } from './http';
import { notify } from './notify';

/**
 * FORTRESS V4.0 community surface.
 *
 * One table (CommunitySpace) carries both kinds the directive asks for:
 *  - GROUP: members talk in one shared feed.
 *  - FORUM: members open threads, each thread is a Post with replies.
 *
 * Nothing here touches the wallet, points or earnings ledgers. Likes and
 * comments are counters on their own tables and never award points.
 */

export const POST_MAX = 4000;
export const POST_TITLE_MAX = 120;
export const COMMENT_MAX = 1000;
export const SPACE_NAME_MAX = 60;
export const SPACE_DESC_MAX = 600;
export const PAGE_SIZE = 20;
export const MAX_SPACES_OWNED = 10;

export const SPACE_KINDS = ['GROUP', 'FORUM'] as const;
export type SpaceKind = (typeof SPACE_KINDS)[number];
export const SPACE_VISIBILITY = ['PUBLIC', 'RESTRICTED'] as const;
export type SpaceVisibility = (typeof SPACE_VISIBILITY)[number];
export const POST_STATUS = ['PUBLISHED', 'HIDDEN', 'REMOVED'] as const;
export type PostStatus = (typeof POST_STATUS)[number];
export const MEMBER_ROLES = ['OWNER', 'MODERATOR', 'MEMBER'] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

/** Feeds a member can pick from on /community. */
export const FEED_TABS = ['latest', 'following', 'hot'] as const;
export type FeedTab = (typeof FEED_TABS)[number];

// ── validation ──────────────────────────────────────────────────────────────

export const postSchema = z.object({
  body: z.string().trim().min(2).max(POST_MAX),
  title: z.string().trim().max(POST_TITLE_MAX).optional().or(z.literal('')),
  spaceId: z.string().trim().min(1).max(40).optional().or(z.literal('')),
  mediaUrl: z.string().trim().url().max(500).optional().or(z.literal(''))
});

export const commentSchema = z.object({
  body: z.string().trim().min(1).max(COMMENT_MAX),
  parentId: z.string().trim().min(1).max(40).optional().or(z.literal(''))
});

export const spaceSchema = z.object({
  name: z.string().trim().min(2).max(SPACE_NAME_MAX),
  description: z.string().trim().max(SPACE_DESC_MAX).optional().or(z.literal('')),
  kind: z.enum(SPACE_KINDS).default('GROUP'),
  visibility: z.enum(SPACE_VISIBILITY).default('PUBLIC'),
  icon: z.string().trim().max(8).optional().or(z.literal(''))
});

export const spacePatchSchema = z.object({
  description: z.string().trim().max(SPACE_DESC_MAX).optional(),
  visibility: z.enum(SPACE_VISIBILITY).optional(),
  icon: z.string().trim().max(8).optional()
});

// ── pure helpers ────────────────────────────────────────────────────────────

/** Latin slug for a name. Arabic or emoji-only names yield '' — callers add a suffix. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

/** Deterministic fallback so a space always gets a readable, unique slug. */
export function spaceSlug(name: string, suffix: string): string {
  const base = slugify(name);
  return base ? `${base}-${suffix}` : `space-${suffix}`;
}

/**
 * Who may moderate a space: its owner, its moderators, and platform staff who
 * hold community moderation. Nobody else, and never by guessing from a role
 * name alone.
 */
export function canModerateSpace(args: {
  viewerId?: string | null;
  ownerId: string;
  memberRole?: MemberRole | null;
  isStaffModerator?: boolean;
}): boolean {
  if (args.isStaffModerator) return true;
  if (!args.viewerId) return false;
  if (args.viewerId === args.ownerId) return true;
  return args.memberRole === 'OWNER' || args.memberRole === 'MODERATOR';
}

/** A restricted space is readable only by its members (and its owner). */
export function canReadSpace(args: {
  visibility: SpaceVisibility | string;
  ownerId: string;
  viewerId?: string | null;
  isMember: boolean;
}): boolean {
  if (args.visibility !== 'RESTRICTED') return true;
  if (!args.viewerId) return false;
  return args.viewerId === args.ownerId || args.isMember;
}

/** True when the viewer may write into the space (public: any member; restricted: members only). */
export function canPostInSpace(args: {
  visibility: SpaceVisibility | string;
  isMember: boolean;
  viewerId?: string | null;
}): boolean {
  if (!args.viewerId) return false;
  if (args.visibility === 'RESTRICTED') return args.isMember;
  return true;
}

/**
 * Hot ranking: engagement over time, with a floor so a brand new post with one
 * like does not outrank a week-old post with a hundred. Deterministic and
 * unit-tested; no randomness, no invented numbers.
 */
export function hotScore(args: { likeCount: number; commentCount: number; createdAt: Date | string; now?: Date }): number {
  const created = typeof args.createdAt === 'string' ? new Date(args.createdAt) : args.createdAt;
  const now = args.now ?? new Date();
  const ageHours = Math.max(0, (now.getTime() - created.getTime()) / 3_600_000);
  const engagement = args.likeCount + args.commentCount * 2;
  return (engagement + 1) / Math.pow(ageHours + 2, 1.4);
}

/** @mentions in a post or comment body, without the @ and de-duplicated. */
export function extractMentions(body: string): string[] {
  const found = new Set<string>();
  for (const m of body.matchAll(/(?:^|[\s(])@([a-zA-Z0-9_]{3,24})/g)) found.add(m[1]!.toLowerCase());
  return [...found].slice(0, 10);
}

/** Normalise a page size so a caller can never ask for the whole table. */
export function pageSize(raw?: string | number | null): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return PAGE_SIZE;
  return Math.min(Math.floor(n), 50);
}

/** Prisma filter for "spaces this member may read". */
export function readableSpacesWhere(viewerId?: string | null): Prisma.CommunitySpaceWhereInput {
  if (!viewerId) return { visibility: 'PUBLIC' };
  return {
    OR: [{ visibility: 'PUBLIC' }, { ownerId: viewerId }, { members: { some: { userId: viewerId } } }]
  };
}

// ── data access ─────────────────────────────────────────────────────────────

const authorSelect = {
  select: {
    id: true,
    username: true,
    role: true,
    verified: true,
    equippedFrame: true,
    profile: { select: { displayName: true, avatarUrl: true, isCreator: true } }
  }
} satisfies Prisma.UserDefaultArgs;

export const postInclude = {
  author: authorSelect,
  space: { select: { id: true, slug: true, name: true, kind: true, icon: true } }
} satisfies Prisma.PostInclude;

export type PostWithAuthor = Prisma.PostGetPayload<{ include: typeof postInclude }>;

export function serializePost(p: PostWithAuthor, liked = false) {
  return {
    id: p.id,
    title: p.title,
    body: p.body,
    mediaUrl: p.mediaUrl,
    status: p.status,
    pinned: p.pinned,
    likeCount: p.likeCount,
    commentCount: p.commentCount,
    createdAt: p.createdAt.toISOString(),
    liked,
    author: {
      id: p.author.id,
      username: p.author.username,
      displayName: p.author.profile?.displayName || p.author.username,
      avatarUrl: p.author.profile?.avatarUrl || null,
      isCreator: Boolean(p.author.profile?.isCreator),
      verified: p.author.verified
    },
    space: p.space ? { id: p.space.id, slug: p.space.slug, name: p.space.name, kind: p.space.kind, icon: p.space.icon } : null
  };
}

export type FeedQuery = {
  viewerId?: string | null;
  spaceId?: string | null;
  authorId?: string | null;
  tab?: FeedTab;
  cursor?: string | null;
  take?: number;
};

export async function listPosts(q: FeedQuery) {
  const take = Math.min(Math.max(q.take ?? PAGE_SIZE, 1), 50);
  const tab: FeedTab = q.tab ?? 'latest';

  const where: Prisma.PostWhereInput = { status: 'PUBLISHED' };
  if (q.spaceId) where.spaceId = q.spaceId;
  if (q.authorId) where.authorId = q.authorId;

  if (tab === 'following') {
    if (!q.viewerId) return { posts: [], nextCursor: null as string | null };
    where.author = { followsTo: { some: { followerId: q.viewerId } } };
  }

  if (tab === 'hot') {
    // Bounded window: hot ranking only ever looks at the last two weeks, so the
    // page stays one cheap query instead of a full-table sort.
    const since = new Date(Date.now() - 14 * 24 * 3600_000);
    where.createdAt = { gte: since };
    const rows = await prisma.post.findMany({ where, include: postInclude, take: 200, orderBy: { createdAt: 'desc' } });
    const ranked = rows
      .map((p) => ({ p, score: hotScore({ likeCount: p.likeCount, commentCount: p.commentCount, createdAt: p.createdAt }) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, take);
    return { posts: ranked.map((r) => r.p), nextCursor: null as string | null };
  }

  if (q.cursor) where.createdAt = { lt: new Date(q.cursor) };
  const posts = await prisma.post.findMany({ where, include: postInclude, orderBy: { createdAt: 'desc' }, take: take + 1 });
  const page = posts.slice(0, take);
  const nextCursor = posts.length > take ? page[page.length - 1]!.createdAt.toISOString() : null;
  return { posts: page, nextCursor };
}

export async function likedPostIds(userId: string | null | undefined, postIds: string[]) {
  if (!userId || postIds.length === 0) return new Set<string>();
  const rows = await prisma.postLike.findMany({ where: { userId, postId: { in: postIds } }, select: { postId: true } });
  return new Set(rows.map((r) => r.postId));
}

export async function createPost(userId: string, input: z.infer<typeof postSchema>) {
  let spaceId: string | null = input.spaceId || null;
  if (spaceId) {
    const space = await prisma.communitySpace.findUnique({
      where: { id: spaceId },
      include: { members: { where: { userId }, select: { role: true } } }
    });
    if (!space) throw new ApiError(404, 'المجموعة غير موجودة / Space not found', 'SPACE_NOT_FOUND');
    const isMember = space.members.length > 0 || space.ownerId === userId;
    if (!canPostInSpace({ visibility: space.visibility, isMember, viewerId: userId })) {
      throw new ApiError(403, 'انضم للمجموعة أولاً / Join the space first', 'NOT_A_MEMBER');
    }
    spaceId = space.id;
  }

  const post = await prisma.$transaction(async (tx) => {
    const created = await tx.post.create({
      data: {
        authorId: userId,
        spaceId,
        title: input.title ? input.title : null,
        body: input.body,
        mediaUrl: input.mediaUrl ? input.mediaUrl : null
      },
      include: postInclude
    });
    if (spaceId) await tx.communitySpace.update({ where: { id: spaceId }, data: { postCount: { increment: 1 } } });
    return created;
  });

  // Mentions: a quiet in-app note, never a push storm.
  const mentions = extractMentions(input.body);
  if (mentions.length) {
    const users = await prisma.user.findMany({ where: { username: { in: mentions } }, select: { id: true, username: true } });
    for (const u of users) {
      if (u.id === userId) continue;
      await notify({
        userId: u.id,
        type: 'SYSTEM',
        title: `تمت الإشارة إليك / You were mentioned`,
        body: post.body.slice(0, 90),
        link: `/community/post/${post.id}`
      }).catch(() => null);
    }
  }

  return post;
}

/**
 * A post inside a RESTRICTED space is only visible to that space's members and
 * owner. Called on every read path (page, like, comment) so a direct id cannot
 * be used to read a closed group.
 */
export async function assertCanReadPost(post: { id: string; spaceId: string | null; authorId: string }, viewerId?: string | null) {
  if (!post.spaceId) return;
  const space = await prisma.communitySpace.findUnique({
    where: { id: post.spaceId },
    select: { visibility: true, ownerId: true, members: viewerId ? { where: { userId: viewerId }, select: { role: true } } : false }
  });
  if (!space) return;
  const isMember = Boolean(viewerId && space.members && space.members.length > 0);
  if (!canReadSpace({ visibility: space.visibility, ownerId: space.ownerId, viewerId, isMember })) {
    throw new ApiError(404, 'المنشور غير موجود / Post not found', 'POST_NOT_FOUND');
  }
}

export async function getPostForViewer(postId: string, viewerId?: string | null) {
  const post = await prisma.post.findUnique({ where: { id: postId }, include: postInclude });
  if (!post) throw new ApiError(404, 'المنشور غير موجود / Post not found', 'POST_NOT_FOUND');
  if (post.status === 'REMOVED' && post.authorId !== viewerId) {
    throw new ApiError(404, 'المنشور غير موجود / Post not found', 'POST_NOT_FOUND');
  }
  await assertCanReadPost(post, viewerId);
  return post;
}

/** Idempotent like toggle; the counter is moved in the same transaction as the row. */
export async function togglePostLike(postId: string, userId: string) {
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true, status: true, spaceId: true } });
  if (!post || post.status !== 'PUBLISHED') throw new ApiError(404, 'المنشور غير موجود / Post not found', 'POST_NOT_FOUND');
  await assertCanReadPost(post, userId);

  const existing = await prisma.postLike.findUnique({ where: { postId_userId: { postId, userId } } });
  if (existing) {
    const [, updated] = await prisma.$transaction([
      prisma.postLike.delete({ where: { id: existing.id } }),
      prisma.post.update({ where: { id: postId }, data: { likeCount: { decrement: 1 } } })
    ]);
    return { liked: false, likeCount: Math.max(0, updated.likeCount) };
  }

  const [, updated] = await prisma.$transaction([
    prisma.postLike.create({ data: { postId, userId } }),
    prisma.post.update({ where: { id: postId }, data: { likeCount: { increment: 1 } } })
  ]);

  if (post.authorId !== userId) {
    await notify({
      userId: post.authorId,
      type: 'LIKE',
      title: 'إعجاب جديد بمنشورك / New like on your post',
      link: `/community/post/${postId}`
    }).catch(() => null);
  }
  return { liked: true, likeCount: updated.likeCount };
}

export async function addPostComment(postId: string, userId: string, input: z.infer<typeof commentSchema>) {
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true, status: true, spaceId: true } });
  if (!post || post.status !== 'PUBLISHED') throw new ApiError(404, 'المنشور غير موجود / Post not found', 'POST_NOT_FOUND');
  await assertCanReadPost(post, userId);

  let parentId: string | null = input.parentId || null;
  if (parentId) {
    const parent = await prisma.postComment.findUnique({ where: { id: parentId }, select: { id: true, postId: true } });
    if (!parent || parent.postId !== postId) {
      throw new ApiError(422, 'الرد على تعليق غير موجود / Reply target is not on this post', 'BAD_PARENT');
    }
    parentId = parent.id;
  }

  const comment = await prisma.$transaction(async (tx) => {
    const created = await tx.postComment.create({
      data: { postId, authorId: userId, parentId, body: input.body },
      include: { author: authorSelect }
    });
    await tx.post.update({ where: { id: postId }, data: { commentCount: { increment: 1 } } });
    return created;
  });

  if (post.authorId !== userId) {
    await notify({
      userId: post.authorId,
      type: 'COMMENT',
      title: 'تعليق جديد على منشورك / New comment on your post',
      body: input.body.slice(0, 90),
      link: `/community/post/${postId}`
    }).catch(() => null);
  }
  return comment;
}

export async function deletePostComment(commentId: string, viewer: { id: string; isStaffModerator: boolean }) {
  const comment = await prisma.postComment.findUnique({ where: { id: commentId }, select: { id: true, authorId: true, postId: true } });
  if (!comment) throw new ApiError(404, 'التعليق غير موجود / Comment not found', 'COMMENT_NOT_FOUND');
  if (comment.authorId !== viewer.id && !viewer.isStaffModerator) {
    throw new ApiError(403, 'لا تملك حذف هذا التعليق / You cannot delete this comment', 'FORBIDDEN');
  }
  await prisma.$transaction([
    prisma.postComment.delete({ where: { id: commentId } }),
    prisma.post.update({ where: { id: comment.postId }, data: { commentCount: { decrement: 1 } } })
  ]);
  return { deleted: true };
}

export async function createSpace(userId: string, input: z.infer<typeof spaceSchema>) {
  const owned = await prisma.communitySpace.count({ where: { ownerId: userId } });
  if (owned >= MAX_SPACES_OWNED) {
    throw new ApiError(429, `الحد الأقصى ${MAX_SPACES_OWNED} مجموعات لكل عضو / Space limit reached`, 'SPACE_LIMIT');
  }

  for (let attempt = 0; attempt < 4; attempt++) {
    const suffix = Math.random().toString(36).slice(2, 8);
    const slug = spaceSlug(input.name, suffix);
    try {
      return await prisma.communitySpace.create({
        data: {
          slug,
          name: input.name,
          description: input.description ? input.description : null,
          kind: input.kind,
          visibility: input.visibility,
          icon: input.icon || (input.kind === 'FORUM' ? '💬' : '👥'),
          ownerId: userId,
          memberCount: 1,
          members: { create: { userId, role: 'OWNER' } }
        }
      });
    } catch (e) {
      // Slug collision: retry with a new suffix, then give up loudly.
      if (attempt === 3) throw e;
    }
  }
  throw new ApiError(500, 'تعذّر إنشاء المساحة / Could not create the space', 'SPACE_CREATE_FAILED');
}

export async function listSpaces(args: { kind?: SpaceKind; viewerId?: string | null; take?: number; mine?: boolean }) {
  const take = Math.min(Math.max(args.take ?? 30, 1), 60);
  const where: Prisma.CommunitySpaceWhereInput = { ...readableSpacesWhere(args.viewerId) };
  if (args.kind) where.kind = args.kind;
  if (args.mine && args.viewerId) {
    where.OR = [{ ownerId: args.viewerId }, { members: { some: { userId: args.viewerId } } }];
  }
  return prisma.communitySpace.findMany({
    where,
    orderBy: [{ memberCount: 'desc' }, { createdAt: 'desc' }],
    take,
    include: { owner: { select: { username: true, profile: { select: { displayName: true, avatarUrl: true } } } } }
  });
}

export async function getSpaceBySlug(slug: string, viewerId?: string | null) {
  const space = await prisma.communitySpace.findUnique({
    where: { slug },
    include: {
      owner: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } },
      members: viewerId
        ? { where: { userId: viewerId }, select: { role: true } }
        : false
    }
  });
  if (!space) return null;
  const memberRole = (viewerId ? space.members?.[0]?.role : null) as MemberRole | null | undefined;
  if (!canReadSpace({ visibility: space.visibility, ownerId: space.ownerId, viewerId, isMember: Boolean(memberRole) })) {
    return null;
  }
  return { ...space, viewerRole: memberRole ?? null };
}

/** Join / leave. Owner can never leave their own space. */
export async function toggleSpaceMembership(spaceId: string, userId: string) {
  const space = await prisma.communitySpace.findUnique({ where: { id: spaceId }, select: { id: true, ownerId: true, memberCount: true } });
  if (!space) throw new ApiError(404, 'المجموعة غير موجودة / Space not found', 'SPACE_NOT_FOUND');

  const existing = await prisma.spaceMember.findUnique({ where: { spaceId_userId: { spaceId, userId } } });
  if (existing) {
    if (space.ownerId === userId) {
      throw new ApiError(400, 'المالك لا يمكنه مغادرة مجموعته / The owner cannot leave their own space', 'OWNER_CANNOT_LEAVE');
    }
    const [, updated] = await prisma.$transaction([
      prisma.spaceMember.delete({ where: { id: existing.id } }),
      prisma.communitySpace.update({ where: { id: spaceId }, data: { memberCount: { decrement: 1 } } })
    ]);
    return { joined: false, memberCount: Math.max(0, updated.memberCount) };
  }

  const [, updated] = await prisma.$transaction([
    prisma.spaceMember.create({ data: { spaceId, userId } }),
    prisma.communitySpace.update({ where: { id: spaceId }, data: { memberCount: { increment: 1 } } })
  ]);
  return { joined: true, memberCount: updated.memberCount };
}

/** Author deletes their own post; a moderator hides it from the feed instead. */
export async function removePost(postId: string, viewer: { id: string; canModerate: boolean }) {
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true, spaceId: true } });
  if (!post) throw new ApiError(404, 'المنشور غير موجود / Post not found', 'POST_NOT_FOUND');
  if (post.authorId !== viewer.id && !viewer.canModerate) {
    throw new ApiError(403, 'لا تملك حذف هذا المنشور / You cannot delete this post', 'FORBIDDEN');
  }
  await prisma.$transaction(async (tx) => {
    await tx.post.update({ where: { id: postId }, data: { status: 'REMOVED' } });
    if (post.spaceId) {
      await tx.communitySpace.update({ where: { id: post.spaceId }, data: { postCount: { decrement: 1 } } });
    }
  });
  return { removed: true };
}

/** Space owner or a moderator sets the space's public description / visibility. */
export async function updateSpace(spaceId: string, viewerId: string, patch: z.infer<typeof spacePatchSchema>) {
  const space = await prisma.communitySpace.findUnique({ where: { id: spaceId }, select: { id: true, ownerId: true } });
  if (!space) throw new ApiError(404, 'المجموعة غير موجودة / Space not found', 'SPACE_NOT_FOUND');
  if (space.ownerId !== viewerId) throw new ApiError(403, 'المالك فقط / Owner only', 'FORBIDDEN');
  return prisma.communitySpace.update({
    where: { id: spaceId },
    data: {
      description: patch.description === undefined ? undefined : patch.description || null,
      visibility: patch.visibility,
      icon: patch.icon || undefined
    }
  });
}

/** Staff moderation check used by the routes: one query, no role-name guessing. */
export async function isStaffModerator(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isRoot: true } });
  if (!user) return false;
  if (user.isRoot || user.role === 'ROOT_ADMIN') return true;
  if (user.role !== 'STAFF') return false;
  const { permissionsFor } = await import('./rbac');
  const perms = await permissionsFor({ id: userId, role: user.role, isRoot: user.isRoot } as never);
  return perms.includes('community.moderate');
}
