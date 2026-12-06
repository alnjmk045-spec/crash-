// @vitest-environment jsdom
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const calls: string[] = [];
let failing: string[] = [];

vi.mock('@/lib/client', () => ({
  money: (n: number) => String(n),
  api: async (url: string) => {
    calls.push(url);
    if (failing.some((f) => url.startsWith(f))) throw new Error('forbidden');
    if (url.startsWith('/api/admin/club/stats')) return { mode: 'DEMO', accounts: 0, activeAgents: 0, pendingDeposits: 0, pendingWithdrawals: 0, rounds: 0, rounds24h: 0, totalStake: 0, totalPayout: 0, houseMargin: 0, liability: 0, lockedFunds: 0, byGame: [] };
    if (url.startsWith('/api/admin/club/tournaments')) return { tournaments: [], flagged: [] };
    if (url.startsWith('/api/admin/club/accounts')) return { accounts: [] };
    if (url.startsWith('/api/admin/club/agents')) return { agents: [] };
    if (url.startsWith('/api/admin/club/games')) return { games: [] };
    if (url.startsWith('/api/admin/club/audit')) return { entries: [] };
    if (url.startsWith('/api/admin/club/kyc')) return { documents: [] };
    return { requests: [] };
  }
}));

import AdminClubPage from '../src/app/admin/club/page';

afterEach(() => {
  cleanup();
  calls.length = 0;
  failing = [];
});

const TABS = ['نظرة عامة', 'الحسابات والأرصدة', 'الإيداعات', 'السحب', 'الوكلاء', 'الألعاب', 'سجل التغييرات'];

describe('admin club tab bar', () => {
  it('renders seven real tab buttons, with الوكلاء fifth', async () => {
    render(createElement(AdminClubPage));
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(TABS);
    expect(tabs[4].tagName).toBe('BUTTON');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    await waitFor(() => expect(calls.length).toBeGreaterThan(5));
  });

  it('clicking الوكلاء selects it and shows the إنشاء وكيل form', async () => {
    render(createElement(AdminClubPage));
    fireEvent.click(screen.getByRole('tab', { name: 'الوكلاء' }));
    expect(screen.getByRole('tab', { name: 'الوكلاء' }).getAttribute('aria-selected')).toBe('true');
    await waitFor(() => expect(screen.getByText('إنشاء وكيل')).toBeTruthy());
    expect(screen.getByLabelText('كود الوكيل')).toBeTruthy();
  });

  it('each tab shows its own panel or loading state, never nothing', async () => {
    render(createElement(AdminClubPage));
    for (const name of TABS) {
      fireEvent.click(screen.getByRole('tab', { name }));
      const shown = () =>
        Boolean(document.querySelector('[role="status"], [role="alert"], .panel, table, h3, [data-panel]'));
      expect(shown(), `${name}: nothing under the tabs right after click`).toBe(true);
      await waitFor(() => expect(document.querySelector('[role="status"]')).toBeNull());
      expect(shown(), `${name}: nothing under the tabs once loaded`).toBe(true);
      expect(screen.getByRole('tab', { name }).getAttribute('aria-selected')).toBe('true');
    }
  });

  it('accounts tab renders its create form on its own', async () => {
    render(createElement(AdminClubPage));
    fireEvent.click(screen.getByRole('tab', { name: 'الحسابات والأرصدة' }));
    await waitFor(() => expect(screen.getByText('إنشاء حساب نادٍ')).toBeTruthy());
  });

  it('a failing call blanks only its own tab', async () => {
    failing = ['/api/admin/club/audit', '/api/admin/club/stats'];
    render(createElement(AdminClubPage));
    await waitFor(() => expect(document.querySelector('[role="status"]')).toBeNull());
    expect(screen.getByRole('alert').textContent).toContain('forbidden');
    fireEvent.click(screen.getByRole('tab', { name: 'الوكلاء' }));
    await waitFor(() => expect(screen.getByText('إنشاء وكيل')).toBeTruthy());
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'سجل التغييرات' }));
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
