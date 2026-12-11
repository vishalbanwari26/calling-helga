// Small talk for the web page, where no model is running. It stands in for the model in answer();
// every number still goes through the same code as in the real calls.
                                             
                                               

const turn = (reply        , reply_en        , x                = {})       => ({ reply, reply_en, reason: 'none', quote: '', reference: '', done: false, ...x });
const ends = (reason        , quote        , reply        , reply_en        ) => turn(reply, reply_en, { reason, quote, done: true });

export function scripted(_c      , s       )       {
  const t = s.lines.at(-1) .de;
  if (/(spreche|rede|telefoniere) (ich )?nicht mit|mensch(en)? (sprechen|anrufen)|nur mit menschen|legen sie auf|don't talk|real person/i.test(t))
    return ends('other', t, 'Das verstehe ich gut. Dann ruft Sie eine Kollegin an. Vielen Dank und einen schönen Tag!', 'I understand. A colleague will call you. Thank you, and have a nice day!');
  if (/weiß (ich )?(es )?nicht|keine ahnung|(sehe|finde) (ich )?(hier |da )?nichts|morgen wieder|nicht im haus|don't know|no idea/i.test(t))
    return ends('clerk_does_not_know', t, 'Alles klar, dann versuchen wir es später noch einmal. Vielen Dank für Ihre Mühe!', 'All right, then we will try again later. Thank you for your trouble!');
  if (/\b(wer|woher|who)\b|computer|roboter|\bki\b|\brobot\b|\bai\b/i.test(t))
    return turn('Ich bin ein KI-Assistent und rufe für Beispielstrom an. Darf ich Ihnen die Zählernummer sagen?', 'I am an AI assistant calling for Beispielstrom. May I tell you the meter number?');
  if (/moment|sekunde|augenblick|warten|one sec|wait/i.test(t)) return turn('Gerne, ich warte.', 'Of course, I will wait.');
  if (/welche (nummer|marktlokation)|which number/i.test(t)) return turn('Bei uns steht {NUMBER}, aber die passt nicht zur Adresse.', 'We have {NUMBER}, but it does not match the address.');
  if (/adresse|straße|wohnung|address|street|flat/i.test(t)) return turn('Es geht um {ADDRESS}. Die Zählernummer ist {METER}.', 'It is about {ADDRESS}. The meter number is {METER}.');
  if (/\b(kunde|kundin|name)\b|customer/i.test(t)) return turn('Das ist {CUSTOMER}.', 'That is {CUSTOMER}.');
  if (s.meterGiven && !/zähler|meter|noch ?mal|wiederhol|again|repeat/i.test(t)) return turn('Finden Sie zu dem Zähler eine Marktlokation?', 'Do you find a market location for that meter?');
  return turn('Gern. Die Zählernummer ist {METER}.', 'Gladly. The meter number is {METER}.');
}
