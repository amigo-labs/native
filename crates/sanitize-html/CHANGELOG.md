# Changelog

## [0.5.1](https://github.com/amigo-labs/native/compare/sanitize-html@0.5.0...sanitize-html@0.5.1) (2027-01-01)


### ⚠ BREAKING CHANGES

* move the documentation site to amigo-labs.dev/native

### Bug Fixes

* **jwt:** reject tokens without the expected aud, iss or sub; xlsx column order; dependencies ([bf246db](https://github.com/amigo-labs/native/commit/bf246db131bf86ee50d4180b970f53b60388baef))
* **sanitize-html:** reject javascript: URLs split by tabs or newlines ([2c462c5](https://github.com/amigo-labs/native/commit/2c462c5e1fbb18300f218532b9d76d9c3163dd70))
* unsafe URLs, process aborts and Node/browser differences in thirteen packages ([35decbb](https://github.com/amigo-labs/native/commit/35decbb7e651316bc5994f9b15fe12c7c1111888))


### Documentation

* move the documentation site to amigo-labs.dev/native ([0abb6bf](https://github.com/amigo-labs/native/commit/0abb6bf767e808b12e81e6fcbfa252fa2ba30ff8))
* **web:** make native.amigo-labs.dev the package documentation ([6407ec2](https://github.com/amigo-labs/native/commit/6407ec2e4761da9a973f44d3e49950ac3bdd9c08))

## [0.5.0](https://github.com/amigo-labs/amigo-native/compare/sanitize-html@0.4.0...sanitize-html@0.5.0) (2026-10-02)


### Features

* enhance WASM performance measurement and visibility ([4c129a7](https://github.com/amigo-labs/amigo-native/commit/4c129a7ff22c93f24e656a0d0f115cfe84c9d22f))
* **sanitize-html,force-layout:** add WASM bindings ([e503717](https://github.com/amigo-labs/amigo-native/commit/e50371724cb0cd9793ce6976f928fb2d21899cae))
* ship WASM bindings for all eligible crates (Angular/React support) ([792802f](https://github.com/amigo-labs/amigo-native/commit/792802f389e26463fad9269a0533d7f14cc8aa3f))


### Bug Fixes

* **build:** stop wasm-pack's pkg/.gitignore from emptying npm tarballs ([6a70b18](https://github.com/amigo-labs/amigo-native/commit/6a70b18577dd14d7776462fe286f15618a306e7b))
* **crates:** regenerate index.js with current versions across 26 crates ([69116f5](https://github.com/amigo-labs/amigo-native/commit/69116f537be60ab9cbae45294e8dd18db2834324))


### Documentation

* full UI/UX pass on the showcase site ([4aea272](https://github.com/amigo-labs/amigo-native/commit/4aea27241137cadabf61999ee3b869810717ea6c))
* **readmes:** restore qualitative perf taglines, keep tables removed ([a7a2f8f](https://github.com/amigo-labs/amigo-native/commit/a7a2f8fef9e7b65b8df165310e3a45f131a8f019))
* **readmes:** strip hardcoded benchmark numbers — dashboard is canonical ([b61b1d6](https://github.com/amigo-labs/amigo-native/commit/b61b1d66966b9138ccafab30f961df397c716335))
* source category from each crate's amigo block ([cbea23f](https://github.com/amigo-labs/amigo-native/commit/cbea23f2b0c0f1d0c59a4150b4ea9a990516562f))
* **specs:** expansion-2026 dual-target plan (draft) ([b30274f](https://github.com/amigo-labs/amigo-native/commit/b30274f74e8d3103d79207c4232e674240a0034a))

## [0.4.0](https://github.com/amigo-labs/amigo-native/compare/sanitize-html@0.3.0...sanitize-html@0.4.0) (2026-08-18)


### Features

* enhance WASM performance measurement and visibility ([4c129a7](https://github.com/amigo-labs/amigo-native/commit/4c129a7ff22c93f24e656a0d0f115cfe84c9d22f))
* **sanitize-html,force-layout:** add WASM bindings ([e503717](https://github.com/amigo-labs/amigo-native/commit/e50371724cb0cd9793ce6976f928fb2d21899cae))
* ship WASM bindings for all eligible crates (Angular/React support) ([792802f](https://github.com/amigo-labs/amigo-native/commit/792802f389e26463fad9269a0533d7f14cc8aa3f))


### Bug Fixes

* **build:** stop wasm-pack's pkg/.gitignore from emptying npm tarballs ([6a70b18](https://github.com/amigo-labs/amigo-native/commit/6a70b18577dd14d7776462fe286f15618a306e7b))
* **crates:** regenerate index.js with current versions across 26 crates ([69116f5](https://github.com/amigo-labs/amigo-native/commit/69116f537be60ab9cbae45294e8dd18db2834324))


### Documentation

* full UI/UX pass on the showcase site ([4aea272](https://github.com/amigo-labs/amigo-native/commit/4aea27241137cadabf61999ee3b869810717ea6c))
* **readmes:** restore qualitative perf taglines, keep tables removed ([a7a2f8f](https://github.com/amigo-labs/amigo-native/commit/a7a2f8fef9e7b65b8df165310e3a45f131a8f019))
* **readmes:** strip hardcoded benchmark numbers — dashboard is canonical ([b61b1d6](https://github.com/amigo-labs/amigo-native/commit/b61b1d66966b9138ccafab30f961df397c716335))
* source category from each crate's amigo block ([cbea23f](https://github.com/amigo-labs/amigo-native/commit/cbea23f2b0c0f1d0c59a4150b4ea9a990516562f))
* **specs:** expansion-2026 dual-target plan (draft) ([b30274f](https://github.com/amigo-labs/amigo-native/commit/b30274f74e8d3103d79207c4232e674240a0034a))

## [0.3.0](https://github.com/amigo-labs/amigo-native/compare/sanitize-html@0.2.1...sanitize-html@0.3.0) (2026-07-21)


### Features

* enhance WASM performance measurement and visibility ([4c129a7](https://github.com/amigo-labs/amigo-native/commit/4c129a7ff22c93f24e656a0d0f115cfe84c9d22f))
* **sanitize-html,force-layout:** add WASM bindings ([e503717](https://github.com/amigo-labs/amigo-native/commit/e50371724cb0cd9793ce6976f928fb2d21899cae))
* ship WASM bindings for all eligible crates (Angular/React support) ([792802f](https://github.com/amigo-labs/amigo-native/commit/792802f389e26463fad9269a0533d7f14cc8aa3f))


### Bug Fixes

* **build:** stop wasm-pack's pkg/.gitignore from emptying npm tarballs ([6a70b18](https://github.com/amigo-labs/amigo-native/commit/6a70b18577dd14d7776462fe286f15618a306e7b))
* **crates:** regenerate index.js with current versions across 26 crates ([69116f5](https://github.com/amigo-labs/amigo-native/commit/69116f537be60ab9cbae45294e8dd18db2834324))


### Documentation

* **readmes:** restore qualitative perf taglines, keep tables removed ([a7a2f8f](https://github.com/amigo-labs/amigo-native/commit/a7a2f8fef9e7b65b8df165310e3a45f131a8f019))
* **readmes:** strip hardcoded benchmark numbers — dashboard is canonical ([b61b1d6](https://github.com/amigo-labs/amigo-native/commit/b61b1d66966b9138ccafab30f961df397c716335))
* **specs:** expansion-2026 dual-target plan (draft) ([b30274f](https://github.com/amigo-labs/amigo-native/commit/b30274f74e8d3103d79207c4232e674240a0034a))

## [0.2.1](https://github.com/amigo-labs/amigo-native/compare/sanitize-html@0.2.0...sanitize-html@0.2.1) (2026-05-07)


### Documentation

* full UI/UX pass on the showcase site ([4aea272](https://github.com/amigo-labs/amigo-native/commit/4aea27241137cadabf61999ee3b869810717ea6c))
* source category from each crate's amigo block ([cbea23f](https://github.com/amigo-labs/amigo-native/commit/cbea23f2b0c0f1d0c59a4150b4ea9a990516562f))
