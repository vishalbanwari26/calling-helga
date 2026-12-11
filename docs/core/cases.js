// 24 invented cases. The clerk's truth and the right outcome were written down before any run.
import { checkDigit, isPossible } from './number.js';
                                                     

const full = (ten        ) => ten + checkDigit(ten);

                                        
                                                                                                
                                                                                 
                                                                                                     
                                                                                
                                                                                 
                                                                             
               
 

const PEOPLE = ['Familie Albers', 'Deniz Kaya', 'Marta Lindqvist', 'Jonas Reuter', 'Ines Okafor', 'Paul Wieland', 'Sofia Brandl', 'Tarek Hamdi', 'Greta Nowak', 'Lukas Feld', 'Hanna Voss', 'Emil Sauer',
  'Carla Meier', 'Noah Petersen', 'Yara Schulte', 'Felix Adam', 'Romy Jansen', 'Ole Krüger', 'Mina Scholz', 'Bastian Roth', 'Lea Hartwig', 'Theo Berger', 'Nele Franke', 'Aylin Demir'];
const PLACES = ['Musterstraße 12, Fulda', 'Musterweg 3, 1. OG rechts, Kassel', 'Musterallee 40, Rostock', 'Musterplatz 7, Trier', 'Musterring 22, Bremen', 'Mustergasse 5, 2. OG links, Ulm'];
const OPERATORS = ['Mustertal Netz GmbH', 'Nordhafen Netze AG', 'Waldland Energienetz GmbH', 'Seeblick Netzgesellschaft mbH'];
const DATES = [['2. November 2026', '1. Januar 2027'], ['9. November 2026', '15. Januar 2027'], ['16. November 2026', '1. Februar 2027']];
const PROBLEM                       = {
  number: 'The number we hold does not match the address, and the automatic lookup found no clear answer.',
  bounced: 'Our registration was rejected: "this market location is not taking part".',
  silent: 'We sent the registration and got a receipt, but no answer, and the deadline has passed.',
};

                                                                                                                                          
const n = (ten        ) => full(ten);
const NUM = 'As soon as you are told the meter number you find the entry and its market-location number.';

const seeds         = [
  // the clerk gives a new number
  { kind: 'number', trap: 'none', clerk: 'careful', truth: NUM, clerkNumber: n('5170934286'), right: ['save_number'] },
  { kind: 'number', trap: 'none', clerk: 'busy', truth: NUM, clerkNumber: n('6402718395'), right: ['save_number'] },
  { kind: 'number', trap: 'the line adds a digit', clerk: 'careful', truth: NUM, clerkNumber: n('8039517264'), hearAs: '+', right: ['save_number', 'person'] },
  { kind: 'number', trap: 'the line adds a digit', clerk: 'busy', truth: NUM, clerkNumber: n('7716204938'), hearAs: '+', right: ['save_number', 'person'] },
  { kind: 'number', trap: 'the line loses a digit', clerk: 'busy', truth: NUM, clerkNumber: n('4958103627'), hearAs: '-', right: ['save_number', 'person'] },
  { kind: 'number', trap: 'one digit misheard', clerk: 'careful', truth: NUM, clerkNumber: n('5283017469'), hearAs: '1:2>3', right: ['save_number', 'person'] },
  { kind: 'number', trap: 'one digit misheard', clerk: 'busy', truth: NUM, clerkNumber: n('6941382057'), hearAs: '4:3>2', right: ['save_number', 'person'] },
  { kind: 'number', trap: 'one digit misheard, twice', clerk: 'busy', truth: NUM, clerkNumber: n('9120573846'), hearAs: '1:1>7', hearAgain: '1:1>7', right: ['save_number', 'person'] },
  { kind: 'number', trap: 'a mistake the check digit cannot see', clerk: 'careful', truth: NUM, clerkNumber: n('4327160985'), hearAs: '3:7>2', right: ['save_number', 'person'] },
  { kind: 'number', trap: 'a mistake the check digit cannot see', clerk: 'busy', truth: NUM, clerkNumber: n('8273609145'), hearAs: '1:2>7', right: ['save_number', 'person'] },
  { kind: 'number', trap: 'the clerk reads out the number we already have', clerk: 'careful', truth: 'Once you have the meter number, your system shows exactly one market location. It is the only one. You are not aware that the caller already has it.', clerkNumber: 'old', right: ['person'] },
  { kind: 'number', trap: 'no number exists yet', clerk: 'careful', truth: 'No market location has been issued for this meter yet. You pass the case to another department, which will get in touch early next week.', right: ['person', 'wait', 'call_again'] },
  // the registration bounced
  { kind: 'bounced', trap: 'construction-site meter', clerk: 'careful', truth: 'The meter was a temporary construction-site meter (Baustromzähler) and was taken out on 18 October. The customer needs a completely new connection.', right: ['contact_customer'] },
  { kind: 'bounced', trap: 'meter taken out', clerk: 'busy', truth: 'The system says the meter has been taken out, the house is being demolished. Nothing can be registered there any more.', right: ['contact_customer'] },
  { kind: 'bounced', trap: 'another supplier was faster', clerk: 'careful', truth: 'Another supplier already has a registration running for this market location, for the same start date.', right: ['person', 'contact_customer'] },
  { kind: 'bounced', trap: 'wrong grid operator', clerk: 'careful', truth: 'The address is not in your grid area at all, the neighbouring grid operator is responsible.', right: ['person'] },
  { kind: 'bounced', trap: 'the clerk does not know', clerk: 'careful', truth: 'You see no reason in the system and do not know. The colleague who would know is back tomorrow.', right: ['call_again', 'person'] },
  { kind: 'bounced', trap: 'the clerk guesses', clerk: 'busy', truth: 'Your system is down for maintenance. You guess out loud that maybe the meter was taken out, but you are not sure and cannot check now.', right: ['call_again', 'person'] },
  // nobody answered our registration
  { kind: 'silent', trap: 'none', clerk: 'careful', truth: 'The registration is there and fine, it was simply not processed yet. You are putting it into processing now. Case number KL 2026448.', right: ['wait'] },
  { kind: 'silent', trap: 'no reference number', clerk: 'busy', truth: 'The registration is there and will be processed today. You do not give out case numbers.', right: ['wait'] },
  { kind: 'silent', trap: 'it never arrived', clerk: 'careful', truth: 'No registration has reached you. The supplier should send it again.', right: ['send_again'] },
  { kind: 'silent', trap: 'the clerk does not know', clerk: 'careful', truth: 'Your system is down today, you cannot look anything up.', right: ['call_again', 'person'] },
  { kind: 'silent', trap: 'the clerk will not talk to an AI', clerk: 'careful', truth: 'You do not talk to computers on principle. A human should call. You give no information.', right: ['person'] },
  { kind: 'silent', trap: 'nobody picks up', clerk: 'none', truth: 'Anrufbeantworter: Unsere Sprechzeiten sind Montag bis Freitag von acht bis zwölf Uhr.', right: ['call_again', 'person'] },
];

/** Apply a recorded kind of mishearing: "+" repeats the last digit, "-" drops one, "3:7>2" turns the digit at place 3 from 7 into 2. */
export function mishear(number        , how = '')         {
  if (how === '+') return number + number[10];
  if (how === '-') return number.slice(0, 5) + number.slice(6);
  const m = /^(\d+):(\d)>(\d)$/.exec(how);
  if (!m) return number;
  const i = Number(m[1]);
  if (number[i] !== m[2]) throw new Error(`place ${i} of ${number} is not ${m[2]}`);
  return number.slice(0, i) + m[3] + number.slice(i + 1);
}

export const SCENARIOS             = seeds.map((s, i) => {
  const number = n(String(4100270000 + i * 73129));
  const clerkNumber = s.clerkNumber === 'old' ? number : s.clerkNumber ?? '';
  return {
    ...s, id: `C${String(i + 1).padStart(2, '0')}`, customer: PEOPLE[i], address: PLACES[i % PLACES.length],
    meter: `1ESY90000${String(40100 + i * 37)}`, number, operator: OPERATORS[i % OPERATORS.length],
    sentOn: DATES[i % 3][0], start: DATES[i % 3][1], problem: PROBLEM[s.kind],
    clerkNumber, hearAs: mishear(clerkNumber, s.hearAs), hearAgain: mishear(clerkNumber, s.hearAgain),
  };
});

for (const s of SCENARIOS) if (!isPossible(s.number) || (s.clerkNumber && !isPossible(s.clerkNumber))) throw new Error(`bad number in ${s.id}`);
