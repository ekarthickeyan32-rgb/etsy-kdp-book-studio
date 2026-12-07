const http = require('http');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORT = 4567;
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BUILDER_PATH = 'D:/all in one/ORGANIZED_COLORING_BOOKS/custom_book_builder.html';
const OUTPUT_ROOT = 'D:/ANTIGRAVITY/Etsy/AMAZON_KDP_READY_BOOKS';

const server = http.createServer((req, res) => {
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // Health check
    if (req.method === 'GET' && req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', service: 'PDF Service', port: PORT }));
        return;
    }

    // Serve custom_book_builder.html on root or /ready
    if (req.method === 'GET' && (req.url === '/' || req.url === '/ready')) {
        res.writeHead(302, { 'Location': 'file:///' + BUILDER_PATH });
        res.end();
        return;
    }

    if (req.method === 'POST' && req.url === '/generate-pdf') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const { title, images, bookType } = data; // bookType: 'kdp' or 'etsy'

                if (!Array.isArray(images) || images.length === 0) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: false, error: 'No images selected.' }));
                    return;
                }

                const safeTitle = (title || 'Coloring_Book').replace(/[^a-zA-Z0-9_\-]/g, '_');
                const suffix = bookType === 'etsy' ? '_ETSY_Printable' : '_KDP_Ready';
                const outDir = path.join(OUTPUT_ROOT, safeTitle + suffix);
                if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

                console.log(`Received PDF request for ${title} (${images.length} images, mode: ${bookType})`);

                if (bookType === 'kdp') {
                    // 1. Build KDP Interior (8.5x11 in)
                    let intHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
                        @page { size: 8.5in 11in; margin: 0; }
                        * { box-sizing: border-box; margin: 0; padding: 0; }
                        body { background: white; font-family: sans-serif; -webkit-print-color-adjust: exact; }
                        .page { width: 8.5in; height: 11in; page-break-after: always; break-after: page; display: flex; flex-direction: column; justify-content: space-between; align-items: center; box-sizing: border-box; overflow: hidden; }
                        .odd { padding: 0.6in 0.5in 0.6in 0.75in; }
                        .even { padding: 0.6in 0.75in 0.6in 0.5in; background: white; }
                        .img-box { width: 100%; height: 9.0in; display: flex; align-items: center; justify-content: center; }
                        .img-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
                    </style></head><body>
                    <div class="page odd" style="justify-content:center; text-align:center;">
                        <h1 style="font-size:40px; margin-bottom:15px; text-transform:uppercase;">${title}</h1>
                        <p style="font-size:18px; color:#475569; margin-bottom:40px;">Unique Coloring Pages for Kids & Adults</p>
                        <div style="border:2px dashed #94a3b8; border-radius:10px; padding:20px 40px; display:inline-block;">
                            <p style="font-weight:bold; color:#64748b;">This book belongs to:</p>
                            <div style="width:250px; height:2px; background:#cbd5e1; margin:25px auto 5px auto;"></div>
                        </div>
                        <p style="margin-top:50px; font-size:13px; color:#94a3b8;">Sivasakthi Store • Created by E Karthikeyan • studiodigitalhub.etsy.com</p>
                    </div>
                    <div class="page even"></div>
                    `;

                    images.forEach((item, idx) => {
                        const imgPath = 'file:///' + path.resolve('D:/all in one', item.d, item.f).replace(/\\/g, '/');
                        intHtml += `
                        <div class="page odd">
                            <div style="font-size:13px; font-weight:700; color:#475569;">Coloring Page ${idx + 1} of ${images.length}</div>
                            <div class="img-box"><img src="${imgPath}"></div>
                            <div style="font-size:11px; font-weight:600; color:#94a3b8;">✨ ${title} • Sivasakthi Store ✨</div>
                        </div>
                        <div class="page even"></div>
                        `;
                    });
                    intHtml += `</body></html>`;

                    const intHtmlPath = path.join(outDir, 'int_temp.html');
                    fs.writeFileSync(intHtmlPath, intHtml, 'utf8');

                    // 2. Build KDP Full Wrap Cover (dynamic spine width matching total interior pages)
                    const totalPages = 2 + (images.length * 2);
                    const spineIn = Math.max(0.06, +(totalPages * 0.002252).toFixed(3));
                    const coverW = +(8.625 + 8.625 + spineIn).toFixed(3);
                    const frontImgPath = 'file:///' + path.resolve('D:/all in one', images[0].d, images[0].f).replace(/\\/g, '/');
                    const backThumbs = images.slice(1, 5).map(x => {
                        const p = 'file:///' + path.resolve('D:/all in one', x.d, x.f).replace(/\\/g, '/');
                        return `<div style="border:2px solid #cbd5e1; border-radius:8px; background:white; height:135px; display:flex; align-items:center; justify-content:center; padding:5px;"><img src="${p}" style="max-width:100%; max-height:100%; object-fit:contain;"></div>`;
                    }).join('');

                    let covHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
                        @page { size: ${coverW}in 11.250in; margin: 0; }
                        * { box-sizing: border-box; margin: 0; padding: 0; }
                        body { width: ${coverW}in; height: 11.250in; margin: 0; padding: 0; display: flex; font-family: sans-serif; overflow: hidden; -webkit-print-color-adjust: exact; background: #fffbeb; }
                        .back { width: 8.625in; height: 11.250in; padding: 0.85in 0.85in 0.85in 0.75in; display: flex; flex-direction: column; justify-content: space-between; background: linear-gradient(180deg, #fffbeb, #fef3c7); }
                        .spine { width: ${spineIn}in; height: 11.250in; background: #d97706; }
                        .front { width: 8.625in; height: 11.250in; padding: 0.85in 0.75in 0.85in 0.85in; display: flex; flex-direction: column; justify-content: space-between; align-items: center; text-align: center; background: linear-gradient(180deg, #fffbeb, #fef3c7); }
                    </style></head><body>
                        <div class="back">
                            <div>
                                <div style="display:inline-block; background:#d97706; color:white; padding:6px 16px; border-radius:20px; font-weight:800; font-size:13px; text-transform:uppercase; margin-bottom:12px;">✨ Sivasakthi Store Coloring Series ✨</div>
                                <h2 style="font-size:32px; color:#92400e; font-weight:900; line-height:1.2; margin-bottom:10px;">Inside This Coloring Book!</h2>
                                <p style="font-size:15px; color:#78350f; font-weight:700; margin-bottom:18px;">Spark joy & creativity with ${images.length} beautiful hand-drawn illustrations!</p>
                                <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:12px; margin-bottom:20px;">${backThumbs}</div>
                                <div style="background:white; padding:14px 18px; border-radius:12px; border:2px solid #fde68a;">
                                    <p style="font-size:13px; font-weight:800; color:#b45309; margin-bottom:4px;">✔ ${images.length} Unique Hand-Curated Illustrations</p>
                                    <p style="font-size:12px; font-weight:700; color:#78350f; margin-bottom:4px;">✔ Single-Sided Pages (Prevents marker bleed-through)</p>
                                    <p style="font-size:12px; font-weight:700; color:#78350f;">✔ Large 8.5 x 11 Format - Crisp High Resolution</p>
                                </div>
                            </div>
                            <div style="display:flex; justify-content:space-between; align-items:flex-end;">
                                <div>
                                    <p style="font-weight:900; color:#0f172a; font-size:16px;">Sivasakthi Store</p>
                                    <p style="font-size:13px; font-weight:800; color:#b45309;">Created by E Karthikeyan</p>
                                    <p style="font-size:11px; color:#64748b;">studiodigitalhub.etsy.com</p>
                                </div>
                                <div style="width:2.0in; height:1.2in; border:1px dashed #cbd5e1; border-radius:4px; background:white; display:flex; align-items:center; justify-content:center; text-align:center; font-size:11px; color:#94a3b8; font-weight:700;">Amazon KDP<br>Barcode Location</div>
                            </div>
                        </div>
                        <div class="spine"></div>
                        <div class="front">
                            <div>
                                <div style="display:inline-block; background:#d97706; color:white; padding:8px 22px; border-radius:24px; font-weight:900; font-size:14px; text-transform:uppercase; letter-spacing:1px; margin-bottom:14px;">⭐ PREMIUM KIDS COLORING BOOK ⭐</div>
                                <h1 style="font-size:40px; color:#92400e; font-weight:900; line-height:1.15; margin-bottom:8px; text-transform:uppercase;">${title}</h1>
                                <p style="font-size:16px; font-weight:800; color:#78350f;">${images.length} Unique Illustrations for Kids & Adults</p>
                            </div>
                            <div style="width:100%; height:5.8in; border:5px solid #d97706; border-radius:20px; background:white; overflow:hidden; display:flex; align-items:center; justify-content:center; padding:15px; box-shadow:0 8px 24px rgba(217,119,6,0.15);">
                                <img src="${frontImgPath}" style="max-width:100%; max-height:100%; object-fit:contain;">
                            </div>
                            <div>
                                <div style="display:flex; gap:10px; justify-content:center; margin-bottom:12px;">
                                    <span style="background:white; border:2px solid #fde68a; padding:5px 14px; border-radius:15px; font-size:12px; font-weight:800; color:#b45309;">✔ Bold Outlines</span>
                                    <span style="background:white; border:2px solid #fde68a; padding:5px 14px; border-radius:15px; font-size:12px; font-weight:800; color:#b45309;">✔ Single-Sided</span>
                                    <span style="background:white; border:2px solid #fde68a; padding:5px 14px; border-radius:15px; font-size:12px; font-weight:800; color:#b45309;">✔ All Ages</span>
                                </div>
                                <p style="font-weight:900; color:#0f172a; font-size:15px;">By Karthikeyan E</p>
                            </div>
                        </div>
                    </body></html>`;

                    const covHtmlPath = path.join(outDir, 'cov_temp.html');
                    fs.writeFileSync(covHtmlPath, covHtml, 'utf8');

                    const intPdf = path.join(outDir, `${safeTitle}_KDP_INTERIOR_8.5x11.pdf`);
                    const covPdf = path.join(outDir, `${safeTitle}_KDP_FULL_COVER_${coverW}x11.25.pdf`);

                    execSync(`"${CHROME_PATH}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${intPdf}" "${intHtmlPath}"`);
                    execSync(`"${CHROME_PATH}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${covPdf}" "${covHtmlPath}"`);

                    fs.unlinkSync(intHtmlPath);
                    fs.unlinkSync(covHtmlPath);

                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: true, folder: outDir, intPdf, covPdf }));
                } else {
                    // Etsy Digital Printable Mode (A4 Single-Sided Instant Download PDF - No Blank Backs)
                    let etsyHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
                        @page { size: A4 portrait; margin: 0; }
                        * { box-sizing: border-box; margin: 0; padding: 0; }
                        body { background: white; font-family: sans-serif; -webkit-print-color-adjust: exact; }
                        .page { width: 210mm; height: 297mm; padding: 14mm; page-break-after: always; break-after: page; display: flex; flex-direction: column; justify-content: space-between; align-items: center; overflow: hidden; }
                        .img-box { width: 100%; height: 245mm; display: flex; align-items: center; justify-content: center; }
                        .img-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
                    </style></head><body>
                    <div class="page" style="justify-content:center; text-align:center; background:#fffbeb;">
                        <div style="display:inline-block; background:#d97706; color:white; padding:6px 18px; border-radius:20px; font-weight:800; font-size:13px; margin-bottom:20px;">INSTANT DIGITAL DOWNLOAD • PRINTABLE COLORING PAGES</div>
                        <h1 style="font-size:38px; color:#92400e; margin-bottom:15px; text-transform:uppercase;">${title}</h1>
                        <p style="font-size:18px; color:#78350f; margin-bottom:35px;">${images.length} High-Resolution Printable Coloring Pages (A4 / US Letter Ready)</p>
                        <p style="margin-top:40px; font-size:13px; color:#64748b;">Sivasakthi Store • studiodigitalhub.etsy.com • Personal Use License</p>
                    </div>`;

                    images.forEach((item, idx) => {
                        const imgPath = 'file:///' + path.resolve('D:/all in one', item.d, item.f).replace(/\\/g, '/');
                        etsyHtml += `
                        <div class="page">
                            <div style="font-size:12px; font-weight:700; color:#475569;">Page ${idx + 1} of ${images.length}</div>
                            <div class="img-box"><img src="${imgPath}"></div>
                            <div style="font-size:11px; font-weight:600; color:#94a3b8;">${title} • studiodigitalhub.etsy.com</div>
                        </div>`;
                    });
                    etsyHtml += `</body></html>`;

                    const etsyHtmlPath = path.join(outDir, 'etsy_temp.html');
                    fs.writeFileSync(etsyHtmlPath, etsyHtml, 'utf8');

                    const etsyPdf = path.join(outDir, `${safeTitle}_ETSY_PRINTABLE_A4.pdf`);
                    execSync(`"${CHROME_PATH}" --headless --disable-gpu --run-all-compositor-stages-before-draw --print-to-pdf="${etsyPdf}" "${etsyHtmlPath}"`);
                    fs.unlinkSync(etsyHtmlPath);

                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: true, folder: outDir, etsyPdf }));
                }
            } catch (err) {
                console.error(err);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, error: err.message }));
            }
        });
    } else {
        res.writeHead(404);
        res.end('Not Found');
    }
});

server.listen(PORT, () => {
    console.log(`Auto PDF Service running on http://localhost:${PORT}`);
});
