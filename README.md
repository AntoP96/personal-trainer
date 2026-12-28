# FORENTRA

Force. Energy. Training.

La tua piattaforma di allenamento personalizzato: segui le schede del tuo coach, registra le prestazioni e controlla i progressi.

Webapp per iPhone che crea la seduta, mostra gli esercizi animati, adatta i carichi e conserva lo storico. Più utenti, funziona anche senza rete.

## Pubblicazione su Vercel

1. **Importa il repository**: su Vercel, Add New > Project. Framework: Other. Nessun comando di build.
2. **Collega il database**: nel progetto apri Storage, aggiungi Neon (Postgres) e collegalo. `DATABASE_URL` viene impostata da sola.
3. **Aggiungi le variabili** in Settings > Environment Variables, per Production:

   | Nome | Valore |
   | --- | --- |
   | `ADMIN_USER` | il tuo nome utente, minuscolo |
   | `ADMIN_PASSWORD` | almeno 10 caratteri |
   | `SESSION_SECRET` | risultato di `openssl rand -hex 32` |

4. **Ripubblica**: Deployments > Redeploy. Le variabili valgono solo dalla pubblicazione successiva.
5. **Entra** con l'utente amministratore. Le tabelle si creano da sole. Poi puoi togliere `ADMIN_USER` e `ADMIN_PASSWORD`.
6. **Sul telefono**: iPhone, apri il sito in Safari, Condividi > Aggiungi alla schermata Home. Android, apri il sito in Chrome, menu > Aggiungi a schermata Home > Installa.

## Ruoli

| Ruolo | Cosa può fare |
| --- | --- |
| Admin | Console `/admin.html`: panoramica, utenti con filtri e azioni multiple, password provvisorie, disconnessione, registro accessi, registro modifiche, esportazione CSV. Vede quanti allenamenti ha ciascuno, non il contenuto. |
| Trainer | Pagina `/trainer.html`: andamento, sedute, carichi, fastidi e peso delle persone associate a lui (lo storico è in sola lettura), schede di allenamento e messaggi con loro. Vede in diretta chi si sta allenando. |
| Utente | Usa l'app e vede solo i propri dati. Nel profilo legge chi è il suo trainer e cosa vede. |

Anche admin e trainer possono usare l'app per i propri allenamenti e avere un trainer. La sezione Coach è la chat con il proprio trainer: la leggono solo i due interessati, e se il trainer cambia ne inizia una nuova. I messaggi si cancellano dopo 30 giorni. Non esiste registrazione libera. Il registro accessi si conserva 90 giorni, quello delle modifiche un anno.

## Schede

Il trainer crea fino a 7 giorni per persona, con serie, ripetizioni, recupero, superserie, note ed esercizi da evitare. Se lascia vuoto il carico, lo adatta l'app. Chi non ha una scheda usa gli allenamenti automatici.

## Segnalazioni

Da `/feedback.html` chiunque scrive agli admin, che rispondono dalla console.

## Notifiche

Si attivano da Coach o dalla pagina del trainer, su ogni dispositivo. Su iPhone servono iOS 16.4 e l'app aggiunta alla schermata Home; su Android bastano Chrome, Edge, Firefox o Samsung Internet, anche senza installarla. Le chiavi si creano da sole e restano nel database. La notifica dice chi ha scritto, non il testo.

## Struttura

- `public/` app, senza build
- `api/login.js` accesso e uscita, `api/password.js` cambio password, `api/users.js` utenti e ruoli, `api/access.js` registro accessi, `api/clients.js` pagina del trainer e schede, `api/data.js` allenamenti, `api/messages.js` messaggi con il trainer, `api/push.js` notifiche, `api/feedback.js` segnalazioni
- `lib/` sessioni, password (scrypt) e database

Dopo una modifica ai file in `public/`, aggiorna il numero di `CACHE` in `public/sw.js`.

## Dati

Peso, misure, fastidi e messaggi sono dati personali delicati: chi amministra il database può leggerli. Avvisa le persone a cui dai un account. Eliminare un utente cancella anche i suoi allenamenti e messaggi.
