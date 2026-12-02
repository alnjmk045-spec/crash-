import { describe, expect, it } from 'vitest';
import { staffForTicket } from '../src/lib/staff-ratings';

describe('staffForTicket', () => {
  it('credits every staff replier plus the assignee, once each, never the customer', () => {
    const ids = staffForTicket(
      [
        { userId: 'cust', isStaff: false },
        { userId: 'a', isStaff: true },
        { userId: 'b', isStaff: true },
        { userId: 'a', isStaff: true }
      ],
      'c'
    );
    expect(ids.sort()).toEqual(['a', 'b', 'c']);
    expect(ids).not.toContain('cust');
  });
  it('handles no assignee and no staff replies', () => {
    expect(staffForTicket([{ userId: 'u', isStaff: false }], null)).toEqual([]);
  });
});
