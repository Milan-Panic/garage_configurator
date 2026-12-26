import { Config } from '@remotion/cli/config'

Config.setChromiumOpenGlRenderer('swangle')
Config.setVideoImageFormat('jpeg')
Config.setJpegQuality(92)
// Kod sajta je montiran u /site; biblioteke uzima odavde, da React i three budu samo jedni.
Config.overrideWebpackConfig((config) => ({
  ...config,
  module: { ...config.module, rules: [...(config.module?.rules ?? []), { test: /\.jsx?$/, resolve: { fullySpecified: false } }] },
  resolve: { ...config.resolve, alias: { ...config.resolve?.alias, '@site': '/site/src' }, modules: ['/video/node_modules', 'node_modules'] },
}))
