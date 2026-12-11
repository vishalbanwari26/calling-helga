export type Kind = 'number' | 'bounced' | 'silent';
export type Action = 'save_number' | 'contact_customer' | 'wait' | 'send_again' | 'call_again' | 'person';

/** What Nomos knows before the call. All invented. */
export interface Case {
  id: string; kind: Kind; customer: string; address: string; meter: string;
  number: string;            // the market-location number on file ('' if none)
  operator: string; sentOn: string; start: string;
  problem: string;           // one plain English sentence
}

/** What the clerk could say is wrong. */
export type Reason = 'meter_removed' | 'other_supplier' | 'wrong_grid' | 'in_progress' | 'never_arrived' | 'clerk_does_not_know' | 'no_person' | 'other';

export interface Line { who: 'agent' | 'clerk'; de: string; en?: string }

/** What the agent knows after hanging up. */
export interface Call {
  lines: Line[];
  number: { value: string; readBack: 'yes' | 'no' | 'not_asked' } | null; // last number heard from the clerk
  meterGiven: boolean;       // the agent told the clerk the customer's meter number
  reason: Reason | null;
  quote: string;             // the clerk's own words behind the reason
  reference: string;
}

export interface Decision { action: Action; save: string | null; why: string }
