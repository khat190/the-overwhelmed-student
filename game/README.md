# The Overwhelmed Student
Needs Node 18+ (20+ recommended).

    npm install
    cp .env.example .env    # optional: add a Gemini key
    npm run dev

No key? The game uses built-in events and rule-based analysis.
The key is read only on the server (server/ai.js); never prefix it with VITE_.
Deploy on Vercel: import the folder and set GEMINI_API_KEY (api/ai.js is the function).
On a static-only host the game still runs, offline mode.
Add rate limiting before sharing a public link, since anyone can call /api/ai.

AI: fresh phone messages each day, group project questions, and the end-of-day reflection.
The badge at the bottom of the screen shows whether AI is live or preset text is in use.
