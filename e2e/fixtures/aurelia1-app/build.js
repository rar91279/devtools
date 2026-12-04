import path from 'node:path';
import webpack from 'webpack';
import { AureliaPlugin } from 'aurelia-webpack-plugin';

const src = path.resolve(import.meta.dir, 'src');

// Aurelia 1 conventions read class names, so the minifier keeps them, as most v1 apps do
const config = {
  mode: process.env.MODE ?? 'production',
  context: import.meta.dir,
  entry: { app: ['aurelia-bootstrapper'] },
  output: { path: path.resolve(import.meta.dir, 'dist'), publicPath: '/dist/', filename: '[name].js', chunkFilename: '[name].chunk.js', clean: true },
  resolve: { extensions: ['.js'], modules: [src, 'node_modules'] },
  devtool: 'source-map',
  module: { rules: [{ test: /\.html$/i, type: 'asset/source' }] },
  optimization: { minimizeOptions: { javascript: { keepClassnames: true, keepFnames: true } } },
  performance: { hints: false },
  plugins: [new AureliaPlugin()],
};

webpack(config, (error, stats) => {
  if (error || stats.hasErrors()) {
    console.error(error ?? stats.toString('errors-only'));
    process.exit(1);
  }
  console.log(stats.toString({ preset: 'minimal' }));
});
