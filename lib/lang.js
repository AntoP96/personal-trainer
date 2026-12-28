// Lingue dell'app e testi delle notifiche, che partono dal server. Il resto è in public/translations.
const NOTES = {
  en: {
    enabledTitle: 'Notifications are on', enabledBody: 'I\'ll let you know here when a message arrives.', newMessage: 'Sent you a message', programUpdated: 'Updated your programme',
    newTicket: 'New report', newTicketBody: 'From {{name}}: {{kind}}', ticketReply: 'Reply to your report', ticketReplyBody: 'Tap to read it',
    testTitle: 'Test notification', testBody: 'Sent by {{name}}. If you can read this, everything works.', kind: { problema: 'problem', idea: 'idea', altro: 'other' },
  },
  it: {
    enabledTitle: 'Notifiche attive', enabledBody: 'Ti avviso qui quando arriva un messaggio.', newMessage: 'Ti ha mandato un messaggio', programUpdated: 'Ha aggiornato la tua scheda',
    newTicket: 'Nuova segnalazione', newTicketBody: 'Da {{name}}: {{kind}}', ticketReply: 'Risposta alla tua segnalazione', ticketReplyBody: 'Tocca per leggerla',
    testTitle: 'Notifica di prova', testBody: 'Inviata da {{name}}. Se la leggi, funziona tutto.', kind: { problema: 'problema', idea: 'idea', altro: 'altro' },
  },
  fr: {
    enabledTitle: 'Notifications activées', enabledBody: 'Je te préviens ici quand un message arrive.', newMessage: 'T\'a envoyé un message', programUpdated: 'A mis à jour ton programme',
    newTicket: 'Nouveau signalement', newTicketBody: 'De {{name}} : {{kind}}', ticketReply: 'Réponse à ton signalement', ticketReplyBody: 'Touche pour la lire',
    testTitle: 'Notification de test', testBody: 'Envoyée par {{name}}. Si tu la lis, tout fonctionne.', kind: { problema: 'problème', idea: 'idée', altro: 'autre' },
  },
  sq: {
    enabledTitle: 'Njoftimet janë aktive', enabledBody: 'Të njoftoj këtu kur vjen një mesazh.', newMessage: 'Të dërgoi një mesazh', programUpdated: 'Përditësoi programin tënd',
    newTicket: 'Raportim i ri', newTicketBody: 'Nga {{name}}: {{kind}}', ticketReply: 'Përgjigje për raportimin tënd', ticketReplyBody: 'Prek për ta lexuar',
    testTitle: 'Njoftim prove', testBody: 'Dërguar nga {{name}}. Nëse e lexon, gjithçka funksionon.', kind: { problema: 'problem', idea: 'ide', altro: 'tjetër' },
  },
};
export const LANGS = Object.keys(NOTES);
export const okLang = (v) => LANGS.includes(v);
export function noteText(lang, v) {
  if (!Array.isArray(v)) return v;
  const d = NOTES[lang] || NOTES.en, p = v[1] || {};
  return d[v[0]].replace(/\{\{(\w+)\}\}/g, (_, k) => (k === 'kind' ? d.kind[p.kind] : p[k]));
}
