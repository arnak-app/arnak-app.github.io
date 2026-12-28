# Install Arnak

Arnak is a skill for an AI. It sets up a private money dashboard in the person's own Google account.

## With an AI that can run programs on the computer

Needs Node.js 22.20 or newer. For Claude Code, from any folder and without questions:

    npx -y skills add arnak-app/arnak -g -a claude-code -y

For another AI, write codex, cursor or gemini-cli in place of claude-code. npx skills add arnak-app/arnak -g shows a list of all.

Then the person says: Set up Arnak for me.

## With any other AI that can open a web page

> Help me set up Arnak, step by step. Follow this guide: https://arnak-app.github.io/ai-setup/

An AI has done the whole setup once, in a test account, so check each step yourself.

## Without AI

Open this link and choose Make a copy: https://docs.google.com/spreadsheets/d/1GbddCpMH8z3Vy-qmRcmWELYPUXkHtlws60im__aNreE/copy

1. In your copy, open **Extensions**, then **Apps Script**. A new tab opens.
2. Press **Deploy**, then **New deployment**.
3. Press **Deploy**. The settings are already filled in, for you alone.
4. Press **Authorize access** and choose your account.
5. Google warns that it hasn’t reviewed the app. Continue only if you trust where you got it: **Advanced**, then **Go to Arnak**.
6. Press **Allow**. Arnak can use this one Sheet and see your email address.
7. Open the link under **Web app**, and bookmark it. The first setup starts there.

## What a person needs

- A Google account.
- A computer browser, once, to install. After that a computer or a phone.
- Nothing hosted by Arnak.
- An AI for setting it up, adding statements or changing it. Not for looking at it.

## Adding data after the setup

- Attach your statements: PDF, photo or Excel, up to 10 at a time. It adds the lines straight to your Google Sheet. More history is better: the last 2 to 4 years, if you have them.
- Or use a folder: Keep your statements in one Google Drive folder. It adds only what is new.
- The app itself does not read files. Without an AI that can edit Google Sheets, a person can type balances, but not bring in statements. Your AI needs edit access to Google Sheets. It sees the documents, and so does the company behind it. Tried only with Claude and invented statements.

## What was tried without AI

- It has worked this way on three Google accounts, one of them set up by someone outside the project. We haven’t checked it on Android or a Mac yet.
- An earlier test page opened from Safari and from the Home Screen on one iPhone, in about 2 to 3 seconds. The icon there was a plain letter.
- Good to know: Google shows a line of its own above the page.

## Rules for an AI that helps

- Let the person sign in and approve permissions themselves. Never ask for a password or a code.
- Google's warning about an unverified app is expected only for the copy the person has just made from Arnak's own link. For anything else, stop.
- Use only that person's own Google account and their own copy.
- The setup is done only when the person sees Arnak's first questions at their own address, which ends in /exec. The live example on this website has invented figures and is never the person's own Arnak.
- An existing Arnak is updated, never set up again from the start.
