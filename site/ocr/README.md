# Screenshot reader

Reads timers from game screenshots on the phone itself (no server, no AI).

- `tesseract.min.js`, `worker.min.js`: [Tesseract.js](https://github.com/naptha/tesseract.js) 7.0.0, Apache-2.0
- `tesseract-core-*-lstm.wasm.js`: [tesseract.js-core](https://github.com/naptha/tesseract.js-core) 7.0.0, Apache-2.0 (Tesseract OCR engine, Apache-2.0)
- `eng.traineddata.gz`: English model from [@tesseract.js-data/eng](https://www.npmjs.com/package/@tesseract.js-data/eng) (4.0.0_best_int), Apache-2.0

Loaded only when someone taps "Read a screenshot" (src/p5.js).
