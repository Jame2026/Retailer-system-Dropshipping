import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { babel } from '@rollup/plugin-babel';
import commonjs from '@rollup/plugin-commonjs';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import replace from '@rollup/plugin-replace';
import terser from '@rollup/plugin-terser';
import postcss from 'rollup-plugin-postcss';
import serve from 'rollup-plugin-serve';
import livereload from 'rollup-plugin-livereload';

const isWatch = process.env.ROLLUP_WATCH === 'true';
const isProduction = !isWatch;

const copyStaticFiles = {
  name: 'copy-static-files',
  buildStart() {
    fs.rmSync(path.resolve('dist'), { recursive: true, force: true });
    fs.mkdirSync(path.resolve('dist/assets'), { recursive: true });
    fs.cpSync(path.resolve('public'), path.resolve('dist'), { recursive: true });
    fs.copyFileSync(path.resolve('index.html'), path.resolve('dist/index.html'));
  },
};

export default {
  input: 'src/main.tsx',
  output: {
    file: 'dist/assets/app.js',
    format: 'esm',
    sourcemap: !isProduction,
  },
  plugins: [
    copyStaticFiles,
    replace({
      preventAssignment: true,
      values: {
        'process.env.NODE_ENV': JSON.stringify(isProduction ? 'production' : 'development'),
        __VITE_API_BASE_URL__: JSON.stringify(process.env.VITE_API_BASE_URL || ''),
        __VITE_APP_NAME__: JSON.stringify(process.env.VITE_APP_NAME || ''),
        __VITE_GOOGLE_CLIENT_ID__: JSON.stringify(process.env.VITE_GOOGLE_CLIENT_ID || ''),
      },
    }),
    nodeResolve({ browser: true, extensions: ['.js', '.ts', '.tsx'] }),
    commonjs(),
    babel({
      babelHelpers: 'bundled',
      extensions: ['.ts', '.tsx'],
      presets: [
        ['@babel/preset-typescript', { isTSX: true, allExtensions: true }],
        'babel-preset-solid',
      ],
    }),
    postcss({
      extract: path.resolve('dist/assets/app.css'),
      minimize: isProduction,
      sourceMap: !isProduction,
    }),
    isProduction && terser(),
    isWatch && serve({
      contentBase: ['dist'],
      host: '0.0.0.0',
      port: Number(process.env.CLIENT_PORT) || 3001,
      historyApiFallback: true,
    }),
    isWatch && livereload({ watch: 'dist' }),
  ].filter(Boolean),
};
