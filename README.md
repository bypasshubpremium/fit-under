# Fit under

For the moment a form says your photo must be under 200 KB and the one you have is several megabytes.

Live: https://bypasshubpremium.github.io/fit-under/

Type the limit, choose KB or MB, and pick the photo or drop it on the page. You get a JPEG that is under the limit, with its size and pixel dimensions next to the original's, and a preview. If your file is already under the limit, the page says so and lets you download it unchanged.

## How it works

- 1 KB is counted as 1,000 bytes and 1 MB as 1,000,000. Some sites count 1,024; a file under the smaller figure passes both.
- "Under" means strictly smaller than the limit.
- Quality is lowered first, from 95 down to 50. Only if the picture is still too big at 50 are its pixel dimensions reduced, to about the largest that fits at that quality.
- Transparent areas become white. Photos that carry a rotation flag come out the right way up.
- The new JPEG has none of the original's metadata (camera, date, location).
- The photo stays in the browser. The page's content policy blocks connections.

## Running it

    python -m http.server

Then open http://localhost:8000/. It has to be served: opening `index.html` as a file does not work.

## Tests

    npm test

No build and no dependencies. The tests run the size search in Node with a made-up encoder and read the page's source; they do not click through the page.

## What it does not do

- It only makes JPEG. A form that wants PNG needs something else.
- It does not crop or set exact dimensions, so "600 × 800 pixels" requirements are not handled.
- It opens what your browser can open. HEIC from an iPhone usually does not open outside Safari.
- Limits under about 1 KB cannot be met: no JPEG is that small.
- Very large pictures can exceed what the browser's canvas can hold.
- Tried in Chrome on Windows only, not in Firefox, Safari, on a real phone or with a screen reader.
