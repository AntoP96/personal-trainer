# Personal trainer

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
   | `ANTHROPIC_API_KEY` | facoltativa, attiva il Coach a consumo |

4. **Ripubblica**: Deployments > Redeploy. Le variabili valgono solo dalla pubblicazione successiva.
5. **Entra** con l'utente amministratore. Le tabelle si creano da sole. Poi puoi togliere `ADMIN_USER` e `ADMIN_PASSWORD`.
6. **Sull'iPhone**: apri il sito in Safari, Condividi > Aggiungi alla schermata Home.

## Ruoli

| Ruolo | Cosa può fare |
| --- | --- |
| Admin | Pannello `/admin.html`: crea utenti, assegna ruolo e trainer, password provvisorie, disattiva, elimina, registro accessi. Vede quanti allenamenti ha ciascuno, non il contenuto. |
| Trainer | Pagina `/trainer.html`, in sola lettura: andamento, sedute, carichi, fastidi e peso delle persone associate a lui. |
| Utente | Usa l'app e vede solo i propri dati. Nel profilo legge chi è il suo trainer e cosa vede. |

Anche admin e trainer possono usare l'app per i propri allenamenti. Non esiste registrazione libera. Il registro accessi si conserva 90 giorni.

## Struttura

- `public/` app, senza build
- `api/login.js` accesso e uscita, `api/password.js` cambio password, `api/users.js` utenti e ruoli, `api/access.js` registro accessi, `api/clients.js` pagina del trainer, `api/data.js` allenamenti, `api/coach.js` chiamate a Claude
- `lib/` sessioni, password (scrypt) e database

Dopo una modifica ai file in `public/`, aggiorna il numero di `CACHE` in `public/sw.js`.

## Dati

Peso, misure e fastidi sono dati personali delicati: chi amministra il database può leggerli. Avvisa le persone a cui dai un account. Eliminare un utente cancella anche i suoi allenamenti.
