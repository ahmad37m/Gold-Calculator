const fs = require('fs');
const path = require('path');
const gradlePath = path.join(__dirname, '..', 'node_modules', 'react-native-pdf-jsi', 'android', 'build.gradle');
if (!fs.existsSync(gradlePath)) {
  console.log('[pdfium] react-native-pdf-jsi is not installed; skipping');
  process.exit(0);
}
let source = fs.readFileSync(gradlePath, 'utf8');
const replacements = [
  [/def pdfiumVersion = ["']r1["']/, 'def pdfiumVersion = "r2"'],
  [/def pdfiumSha256 = ["'][a-f0-9]{64}["']/, 'def pdfiumSha256 = "330913954b8bf09f246fb907aecbc282e164e68c8dd647aab48718a679d19903"'],
  [/(["']?arm64-v8a["']?\s*:\s*)["'][a-f0-9]{64}["']/, '$1"3e91e93d0291bbdfa23cebff9c8324258b207b52dac60c372301c4f43e2d6574"'],
  [/(["']?armeabi-v7a["']?\s*:\s*)["'][a-f0-9]{64}["']/, '$1"45a3af3a25e79530b4f766d2bfe616405f77223f5f74b704f99e0828ae97dafa"'],
  [/(["']?x86["']?\s*:\s*)["'][a-f0-9]{64}["']/, '$1"7f7e52b53ecf50845eb904481cd58b7796771eb0973f26a22916347efdb3b9bf"'],
  [/(["']?x86_64["']?\s*:\s*)["'][a-f0-9]{64}["']/, '$1"b81f5745cf76edb37c9b213a5ed18e30b8c155f1dc722d2bb5384386f65a3d9a"'],
];
for (const [pattern, replacement] of replacements) {
  if (!pattern.test(source)) throw new Error('[pdfium] Expected Gradle setting not found: ' + pattern);
  source = source.replace(pattern, replacement);
}
fs.writeFileSync(gradlePath, source);
console.log('[pdfium] Configured verified PDFium Android r2 release and ABI checksums');
