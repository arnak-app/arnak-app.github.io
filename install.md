# Install Arnak

Arnak is a skill for an AI. It sets up a private money dashboard in the person's own Google account.

## With an AI that can run programs on the computer

Needs Node.js 22.20 or newer.

    npx skills add arnak-app/arnak

Then the person says: Set up Arnak for me.

## With any other AI that can open a web page

> Help me set up Arnak, step by step. Follow this guide: https://github.com/arnak-app/arnak/blob/main/docs/agent/install.md

No AI has done a whole setup yet, so check each step yourself.

## Without AI

Open this link and choose Make a copy: https://docs.google.com/spreadsheets/d/1OSUTRgsNoKxm4wdetee1buLF1lH6pgXOYdGbZK_qV7Y/copy

1. On a computer, open the Arnak link and press **Make a copy**. The app comes with the Google Sheet.
2. In your copy, open **Extensions**, then **Apps Script**.
3. Press **Deploy**, then **New deployment**, then **Deploy** again. The settings are already filled in, for you alone.
4. Press **Authorize access** and choose your account. Google warns that it hasn’t verified the app. For the copy you just made, that’s expected: press **Advanced**, **Go to Arnak**, then **Allow**.
5. Open the **Web app** address. The first setup starts there.

## What a person needs

- A Google account.
- A computer browser, once, to install. After that a computer or a phone.
- Nothing hosted by Arnak.
- An AI for setting it up, adding statements or changing it. Not for looking at it.

## Adding data after the setup

- Attach your statements: PDF, photo or Excel, up to 10 at a time. It adds the lines straight to your Google Sheet. More history is better: the last 2 to 4 years, if you have them.
- Or use a folder: Keep your statements in one Google Drive folder. It adds only what is new.
- The app itself does not read files. Without an AI that can edit Google Sheets, a person can type balances, but not bring in statements. Your AI must be able to edit Google Sheets, and it sees the documents, as does the company behind it. Tried only with Claude and invented statements.

## What was tried without AI

- It has worked this way on three Google accounts, one of them set up by someone outside the project. We haven’t checked it on Android or a Mac yet.
- An earlier test page opened from Safari and from the Home Screen on one iPhone, in about 2 to 3 seconds. The icon there was a plain letter.
- Good to know: Google shows a line of its own above the page.

## Rules for an AI that helps

- Let the person sign in and approve permissions themselves. Never ask for a password or a code.
- Google's warning about an unverified app is expected only for the copy the person has just made from Arnak's own link. For anything else, stop.
- Use only that person's own Google account and their own copy.
- Show the app with invented figures before any real ones are added.
- An existing Arnak is updated, never set up again from the start.
