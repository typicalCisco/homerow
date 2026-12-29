# Homerow

An offline typing app in the style of [Monkeytype](https://monkeytype.com), with letter group and punctuation lessons and a map of your weak keys. Made by **Cisc**, with [AI help](#made-with-ai).

**[Try it in your browser](https://typicalcisco.github.io/homerow/)**, or install it below to use it without internet.

![A typing test in Homerow](docs/typing.png)

- Timed tests, word counts, quotes, code, full sentences, the alphabet, or your own text
- 14 punctuation and symbol lessons, each ending in a timed test
- Letter group lessons for speed (th, ing, tion, con), and one made from your own slowest groups
- A first-try wpm next to the usual one, which counts only the words you typed without a mistake
- Your fastest and slowest words, three-word runs and letter groups
- A second caret to race: your usual speed, or your best on that exact text when you repeat it
- Drills and a lesson built from the keys you miss most
- Milestones for speed, tests, days in a row, time and lessons, with a short celebration when you reach one
- A daily dose: one short fact a day to type, and a page to reread the ones you have typed, with your speeds
- A button that downloads new doses when you want them
- Word lists in 22 languages, and your Monkeytype history if you import its CSV

Everything you type stays on your computer. There is no account, and it works without internet. The app goes online only when you press **Get new doses**, which downloads `doses.json` from this repository and sends nothing about you.

## Install on Windows

1. Download [Homerow-Windows.zip](https://github.com/typicalCisco/homerow/releases/latest/download/Homerow-Windows.zip).
2. Right-click it and choose **Extract All**.
3. In the extracted folder, double-click **Install Homerow**. Windows may warn that it doesn't know the publisher, because the app isn't signed. Choose **More info**, then **Run anyway**.
4. Open Homerow from the Start menu.

It uses Microsoft Edge or Google Chrome to show its window. To take it away, double-click **Remove Homerow**.

## Install on a Mac

The app is called **Homerow Typing** on a Mac, because another Mac app already uses the name Homerow. It has its own window and needs no other browser. It works on Apple and Intel Macs with macOS 13.3 or later, and is tested on macOS 15 and 26.

1. Download [Homerow-Typing-Mac.zip](https://github.com/typicalCisco/homerow/releases/latest/download/Homerow-Typing-Mac.zip) and open it.
2. Drag **Homerow Typing** into your Applications folder and open it.
3. Your Mac will say that it could not check the app, because it doesn't come from a developer registered with Apple. Click **Done**, not **Move to Trash**.
4. Open the Apple menu > **System Settings** > **Privacy & Security**, scroll down to **Security**, and click **Open Anyway**. The button is there for about an hour after step 2.
5. Confirm, and enter your Mac password if it asks. You do this once for each version you download.

Apple explains [these steps and their risks](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unidentified-developer-mh40616/mac). If you would rather not, use the [web page](https://typicalcisco.github.io/homerow/).
To take the app away, drag it from Applications to the Trash. Your results are kept.

## Install on Linux

You need Chromium, Chrome, Brave, Vivaldi or Edge. Download [Homerow-Linux.tar.gz](https://github.com/typicalCisco/homerow/releases/latest/download/Homerow-Linux.tar.gz), then:

    tar xzf Homerow-Linux.tar.gz
    cd homerow
    ./install.sh

Open your app launcher and type `homerow`. On Omarchy, the "omarchy" theme copies your desktop colours.
`./install.sh --remove` takes the app away and keeps your results.

![The lessons](docs/lessons.png)

## Your results

They live in `~/.local/share/homerow/profile` on Linux, `%LOCALAPPDATA%\Homerow\profile` on Windows, and `~/Library/WebKit/io.github.typicalcisco.homerow-typing` on a Mac. An update keeps them. The web page keeps its own results in your browser, so clearing that browser's data clears them. **Stats > Save backup** makes a copy.

## Change it

There is no build step. Edit a file and open `app/index.html` in a browser.

- `app/js/content.js`: lessons and code snippets
- `app/js/reading.js`: practice sentences and daily doses. After changing a dose, run `node tools/doses.js`; once `doses.json` is in the main branch, the button delivers it
- `app/js/themes.js`: themes
- `app/js/store.js`: default settings
- `tools/build-data.py`: which Monkeytype word lists are included

`node --test test/engine.test.js` checks the scoring. `tools/package.sh` and `tools/package-windows.sh` make the downloads. `tools/package-mac.sh` makes the Mac one from `mac/`, and only runs on a Mac.
To publish a new version, open **Actions > Check and release > Run workflow** on GitHub and give it a number. It tests the app on Windows and on Macs first, then updates the downloads and the web page.

## Made with AI

Homerow was Cisc's idea. Cisc chose the features, tried them out and decided what to change. [Claude](https://claude.com), an AI made by Anthropic, wrote the code, the lessons, the practice sentences and the daily doses. AI can get facts wrong, so if a dose looks off, please [open an issue](https://github.com/typicalCisco/homerow/issues).

## Licence and credits

Copyright (C) 2026 Cisc. Homerow is free software under the [GNU GPL, version 3](LICENSE): use it, change it and share it under the same licence. It comes with no warranty.

Word lists and quotes come from [Monkeytype](https://github.com/monkeytypegame/monkeytype) (GPL-3.0). Roboto Mono and Lexend Deca are under the SIL Open Font License 1.1. Homerow is a separate project, not affiliated with Monkeytype or with the Homerow app for Mac.
