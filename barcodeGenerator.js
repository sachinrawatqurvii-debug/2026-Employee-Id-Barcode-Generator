const fs = require('fs');
const path = require('path');
const bwipjs = require('bwip-js');
const PDFDocument = require('pdfkit');
const csv = require('csv-parser');

const csvFilePath = 'EMP.csv';
const outputDir = 'output';
const outputPdfPath = path.join(outputDir, 'employee-barcodes.pdf');

// Layout configuration
const barcodeWidth = 120;
const barcodeHeight = 40;
const padding = 20;
const itemsPerRow = 4;

// Ensure output directory exists
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
}

// Read CSV and extract only Name and ID
const readCSV = () => {
    return new Promise((resolve, reject) => {
        const results = [];
        fs.createReadStream(csvFilePath)
            .pipe(csv())
            .on('data', (row) => {
                const keys = Object.keys(row);
                const name = row[keys[0]]?.trim().split(" / ")[0];
                const id = row[keys[1]]?.trim();
                if (name && id) {
                    results.push({ name, id });
                }
            })
            .on('end', () => resolve(results))
            .on('error', reject);
    });
};

// Generate Code128 barcode buffer
const generateBarcode = (text) => {
    return new Promise((resolve, reject) => {
        bwipjs.toBuffer({
            bcid: 'code128',
            text: text,
            scale: 3,
            height: 10,
            includetext: false,
        }, (err, png) => {
            if (err) reject(err);
            else resolve(png);
        });
    });
};

// Main function
(async () => {
    const employees = await readCSV();

    const doc = new PDFDocument({ size: 'A4', margin: 20 });
    doc.pipe(fs.createWriteStream(outputPdfPath));

    let x = 20;
    let y = 20;
    let count = 0;

    for (const emp of employees) {
        const { name, id } = emp;

        const barcodeImage = await generateBarcode(id);

        // Draw barcode
        doc.image(barcodeImage, x, y, { width: barcodeWidth, height: barcodeHeight });

        // Draw name and ID
        doc.fontSize(8)
            .text(name, x, y + barcodeHeight + 5, { width: barcodeWidth, align: 'center' })
            .text(`ID: ${id}`, x, y + barcodeHeight + 20, { width: barcodeWidth, align: 'center' });

        count++;
        if (count % itemsPerRow === 0) {
            y += barcodeHeight + 45;
            x = 20;
        } else {
            x += barcodeWidth + padding;
        }

        // New page if needed
        if (y + barcodeHeight + 50 > doc.page.height - 40) {
            doc.addPage();
            x = 20;
            y = 20;
        }
    }

    doc.end();
    console.log(`✅ PDF generated: ${outputPdfPath}`);
})();