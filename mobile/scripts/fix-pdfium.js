const fs = require('fs');
const path = require('path');
const gradlePath = path.join(__dirname, '..', 'node_modules', 'react-native-pdf-jsi', 'android', 'build.gradle');
if (!fs.existsSync(gradlePath)) {
  console.log('[pdfium] react-native-pdf-jsi is not installed; skipping');
  process.exit(0);
}
let source = fs.readFileSync(gradlePath, 'utf8');
function replaceRequired(pattern, replacement, label) {
  if (!pattern.test(source)) throw new Error('[pdfium] Expected Gradle setting not found: ' + label);
  source = source.replace(pattern, replacement);
}
replaceRequired(/def pdfiumVersion = ["']r1["']/, 'def pdfiumVersion = "r2"', 'PDFium release version');
replaceRequired(/def pdfiumSha256 = ["'][a-f0-9]{64}["']/, 'def pdfiumSha256 = "330913954b8bf09f246fb907aecbc282e164e68c8dd647aab48718a679d19903"', 'PDFium archive checksum');
const abiChecksums = {
  'arm64-v8a': '3e91e93d0291bbdfa23cebff9c8324258b207b52dac60c372301c4f43e2d6574',
  'armeabi-v7a': '45a3af3a25e79530b4f766d2bfe616405f77223f5f74b704f99e0828ae97dafa',
  'x86': '7f7e52b53ecf50845eb904481cd58b7796771eb0973f26a22916347efdb3b9bf',
  'x86_64': 'b81f5745cf76edb37c9b213a5ed18e30b8c155f1dc722d2bb5384386f65a3d9a'
};
for (const [abi, checksum] of Object.entries(abiChecksums)) {
  const lines = source.split('\n');
  const index = lines.findIndex(line => line.includes(abi) && /[a-f0-9]{64}/i.test(line));
  if (index < 0) throw new Error('[pdfium] ABI checksum entry not found: ' + abi);
  lines[index] = lines[index].replace(/[a-f0-9]{64}/i, checksum);
  source = lines.join('\n');
}
fs.writeFileSync(gradlePath, source);
console.log('[pdfium] Configured PDFium Android r2 release and ABI checksums');
