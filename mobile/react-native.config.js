const path = require('path');

const ortRoot = path.dirname(require.resolve('onnxruntime-react-native/package.json'));

module.exports = {
  dependencies: {
    'onnxruntime-react-native': {
      root: ortRoot,
      platforms: {
        android: {
          sourceDir: path.join(ortRoot, 'android'),
          packageImportPath: 'import ai.onnxruntime.reactnative.OnnxruntimePackage;',
          packageInstance: 'new OnnxruntimePackage()',
        },
      },
    },
  },
};
