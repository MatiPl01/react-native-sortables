# [1.12.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.11.1...v1.12.0) (2027-01-02)


### Features

* add layoutAnimationDuration to Grid and Flex ([#709](https://github.com/MatiPl01/react-native-sortables/issues/709)) ([0dcf966](https://github.com/MatiPl01/react-native-sortables/commit/0dcf9665779c39fb2c9aaee32b561f601ceee311))

## [1.11.1](https://github.com/MatiPl01/react-native-sortables/compare/v1.11.0...v1.11.1) (2026-12-26)


### Bug Fixes

* start auto scroll at the current scroll position ([#703](https://github.com/MatiPl01/react-native-sortables/issues/703)) ([7672512](https://github.com/MatiPl01/react-native-sortables/commit/7672512550cc51835082d599ee32207c4af8cde6))

# [1.11.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.10.1...v1.11.0) (2026-12-23)


### Bug Fixes

* **grid:** Anchor resized items by key during drag and release ([#685](https://github.com/MatiPl01/react-native-sortables/issues/685)) ([04a7ca5](https://github.com/MatiPl01/react-native-sortables/commit/04a7ca59c12c78962b421b29da92099dd617a7d8))
* **web:** Apply the final drag movement before reporting the drop order ([#684](https://github.com/MatiPl01/react-native-sortables/issues/684)) ([ac2fe1c](https://github.com/MatiPl01/react-native-sortables/commit/ac2fe1c7ac8c051a4c68e14369ce59b48f876651)), closes [#681](https://github.com/MatiPl01/react-native-sortables/issues/681)
* Auto scroll not moving at low speeds ([#653](https://github.com/MatiPl01/react-native-sortables/issues/653)) ([1a3d102](https://github.com/MatiPl01/react-native-sortables/commit/1a3d102f632c67ef719be4293f943b6f014355db))
* Auto scroll using props from the first render on web ([#654](https://github.com/MatiPl01/react-native-sortables/issues/654)) ([a55a63c](https://github.com/MatiPl01/react-native-sortables/commit/a55a63cd1c15d3f7088ebaf5ee0ed7540300bd78))
* Broken sorting with autoAdjustOffsetDuringDrag ([#606](https://github.com/MatiPl01/react-native-sortables/issues/606)) ([5eded40](https://github.com/MatiPl01/react-native-sortables/commit/5eded404a771e9131fc22bf9f0ce55b06b35be7e))
* Clear the stable callback value on unmount ([#621](https://github.com/MatiPl01/react-native-sortables/issues/621)) ([71e85b4](https://github.com/MatiPl01/react-native-sortables/commit/71e85b453b9a3a258e8b82447e6f5caf8e020a52)), closes [#619](https://github.com/MatiPl01/react-native-sortables/issues/619)
* Colliding keys of flex children wrapped in fragments ([#652](https://github.com/MatiPl01/react-native-sortables/issues/652)) ([8914233](https://github.com/MatiPl01/react-native-sortables/commit/8914233369c70b7615bc8bb14ff4838489cbeb2b))
* Custom handle offset when the handle is left of the screen edge ([#641](https://github.com/MatiPl01/react-native-sortables/issues/641)) ([39b2a60](https://github.com/MatiPl01/react-native-sortables/commit/39b2a605c2ad1ec001210a1e414330e821a734b8))
* Default keyExtractor returning the same key for all objects ([#643](https://github.com/MatiPl01/react-native-sortables/issues/643)) ([b8ea4ea](https://github.com/MatiPl01/react-native-sortables/commit/b8ea4ea50115215a62b3451d7377cd69a13345ce))
* Don't swallow presses on gesture-handler buttons inside items ([#620](https://github.com/MatiPl01/react-native-sortables/issues/620)) ([8b88cdf](https://github.com/MatiPl01/react-native-sortables/commit/8b88cdfbf34cab7ef2d07d40cc95af05bb6342ce)), closes [#617](https://github.com/MatiPl01/react-native-sortables/issues/617)
* Drag callbacks order and state for very short and overlapping drags ([#640](https://github.com/MatiPl01/react-native-sortables/issues/640)) ([9d9c157](https://github.com/MatiPl01/react-native-sortables/commit/9d9c1572895b8c9a485279378e41c7df8d8aac70))
* Exclude tests and include the license in the package ([#670](https://github.com/MatiPl01/react-native-sortables/issues/670)) ([e60794d](https://github.com/MatiPl01/react-native-sortables/commit/e60794d5cb4b2abada92c1424e7f54643a5e07d2))
* Flex group offsets in reverse directions and size of an empty container ([#650](https://github.com/MatiPl01/react-native-sortables/issues/650)) ([0c09686](https://github.com/MatiPl01/react-native-sortables/commit/0c096868a33d74fce034b33816ab62ec8dbf0dfc))
* Flex items not moved next to fixed items and after a line change ([#660](https://github.com/MatiPl01/react-native-sortables/issues/660)) ([19816c5](https://github.com/MatiPl01/react-native-sortables/commit/19816c5e8bd8b0461f788c1836c5fde0fb3e5eae))
* Flex items reordered to wrong places around line wraps and fixed items ([#655](https://github.com/MatiPl01/react-native-sortables/issues/655)) ([193c3aa](https://github.com/MatiPl01/react-native-sortables/commit/193c3aa1c45f11b455ba034114b9c3fbf0d0ebb5))
* Grid container not shrinking with autoAdjustOffsetDuringDrag ([#636](https://github.com/MatiPl01/react-native-sortables/issues/636)) ([eebad53](https://github.com/MatiPl01/react-native-sortables/commit/eebad53dd7d5cc4604001ba0aa5a3ea472ba7a49))
* Haptics not triggered when hapticsEnabled is turned on after mount ([#648](https://github.com/MatiPl01/react-native-sortables/issues/648)) ([cd01d74](https://github.com/MatiPl01/react-native-sortables/commit/cd01d74bc7ab448c21095f3ea9b9872afdc8010d))
* Horizontal grid not laid out again after changing rows ([#647](https://github.com/MatiPl01/react-native-sortables/issues/647)) ([bcabd68](https://github.com/MatiPl01/react-native-sortables/commit/bcabd68487a2c8833ae326a20f878822a65b9c80))
* Item measurements lost when the sortable is hidden with Activity ([#644](https://github.com/MatiPl01/react-native-sortables/issues/644)) ([b727d3a](https://github.com/MatiPl01/react-native-sortables/commit/b727d3a3325874b5b079e91e7e7b257215671260))
* Item measurements stuck after removing items ([#625](https://github.com/MatiPl01/react-native-sortables/issues/625)) ([5d8d6b1](https://github.com/MatiPl01/react-native-sortables/commit/5d8d6b106d553342f2a03ce902d2b4dee70fcf6d))
* Items alignment in a nowrap flex with a bounded cross size ([#651](https://github.com/MatiPl01/react-native-sortables/issues/651)) ([d6ec68d](https://github.com/MatiPl01/react-native-sortables/commit/d6ec68dfc714dd40adfd3c82955cb4272609b9af))
* keep drag gestures, scrolling and portal drops in sync ([#698](https://github.com/MatiPl01/react-native-sortables/issues/698)) ([52d09a0](https://github.com/MatiPl01/react-native-sortables/commit/52d09a04a0321cef61362bcf4619cea050e27f3e))
* Keep grid items visible when restoring the scroll offset ([#673](https://github.com/MatiPl01/react-native-sortables/issues/673)) ([88a1d28](https://github.com/MatiPl01/react-native-sortables/commit/88a1d282cbe391b0c26d390bd6ce7e2dd792f908))
* **grid:** Keep the grab point stable when items resize during drag ([#680](https://github.com/MatiPl01/react-native-sortables/issues/680)) ([eb35072](https://github.com/MatiPl01/react-native-sortables/commit/eb35072ab6aa965aae4f80adf79d5e4536a43e1a)), closes [#681](https://github.com/MatiPl01/react-native-sortables/issues/681) [#682](https://github.com/MatiPl01/react-native-sortables/issues/682)
* **grid:** Measure changed cards before expanding on drop ([#690](https://github.com/MatiPl01/react-native-sortables/issues/690)) ([ab84e18](https://github.com/MatiPl01/react-native-sortables/commit/ab84e186950d1a96d48b44b9daff0c454e41a17a))
* Native context menu dismissed when long pressing an item ([#634](https://github.com/MatiPl01/react-native-sortables/issues/634)) ([48baeef](https://github.com/MatiPl01/react-native-sortables/commit/48baeefaddb1e0a113ec0ea0464dc5aeeefa545a))
* Old architecture code paths used on the New Architecture ([#637](https://github.com/MatiPl01/react-native-sortables/issues/637)) ([cdd118b](https://github.com/MatiPl01/react-native-sortables/commit/cdd118b4985d1972d3b2d20a38da0708688508df))
* onDoubleTap never called when onTap is also set ([#656](https://github.com/MatiPl01/react-native-sortables/issues/656)) ([4647f68](https://github.com/MatiPl01/react-native-sortables/commit/4647f68db381fde99b0fa0bf5c683d985d6be77c))
* onDragEnd returning the old order after other items changed places ([#649](https://github.com/MatiPl01/react-native-sortables/issues/649)) ([6aa9423](https://github.com/MatiPl01/react-native-sortables/commit/6aa94230a3e89b363b096636de9db880afeb335c))
* Preserve Android input focus when appending sortable rows ([#666](https://github.com/MatiPl01/react-native-sortables/issues/666)) ([5fa66ba](https://github.com/MatiPl01/react-native-sortables/commit/5fa66bac26f07270573adc84ac7b6012831ed36a))
* preserve drag gestures after web resizing and improve interactive examples ([#696](https://github.com/MatiPl01/react-native-sortables/issues/696)) ([082b201](https://github.com/MatiPl01/react-native-sortables/commit/082b201c6a54d4f023c020d08821bd6199c62db9))
* preserve scroll position across sortable remounts and keep example previews moving ([#692](https://github.com/MatiPl01/react-native-sortables/issues/692)) ([9db5aae](https://github.com/MatiPl01/react-native-sortables/commit/9db5aaeec19ca47b39eec25a286ba00510c6b8ff))
* Resolve the Hermes compiler for Android release builds ([#669](https://github.com/MatiPl01/react-native-sortables/issues/669)) ([c1ee5f0](https://github.com/MatiPl01/react-native-sortables/commit/c1ee5f013eef6321a02cd00ebb71cd92ef792f23))
* Show the correct tab names in the Flex navigation example ([#667](https://github.com/MatiPl01/react-native-sortables/issues/667)) ([7d49916](https://github.com/MatiPl01/react-native-sortables/commit/7d49916ece6fa3bd6e93d0c2d1bd865017851c09))
* Sortable.Layer ignoring view props ([#642](https://github.com/MatiPl01/react-native-sortables/issues/642)) ([6494107](https://github.com/MatiPl01/react-native-sortables/commit/64941077f21e354e7be6453e635f5e0be8a540cb))
* Stop passing Reanimated dependencies on native in remaining hooks ([#618](https://github.com/MatiPl01/react-native-sortables/issues/618)) ([e0d53d5](https://github.com/MatiPl01/react-native-sortables/commit/e0d53d577be56f0efc4945b1a73443a991be49d5)), closes [#613](https://github.com/MatiPl01/react-native-sortables/issues/613) [#614](https://github.com/MatiPl01/react-native-sortables/issues/614) [#614](https://github.com/MatiPl01/react-native-sortables/issues/614)
* Update the docs demo dependencies and web configuration ([#671](https://github.com/MatiPl01/react-native-sortables/issues/671)) ([3643ef7](https://github.com/MatiPl01/react-native-sortables/commit/3643ef75151bd83f6da8e65ff5df767589cf8828))


### Features

* **example:** Add Zeego context menus to Grid and Flex ([#679](https://github.com/MatiPl01/react-native-sortables/issues/679)) ([3d5fce3](https://github.com/MatiPl01/react-native-sortables/commit/3d5fce3e73c30fdf1a9344f81f6fc567edee93ba))
* allow responsive item widths in Sortable.Flex ([#683](https://github.com/MatiPl01/react-native-sortables/issues/683)) ([cb8134a](https://github.com/MatiPl01/react-native-sortables/commit/cb8134ae4ea6468b405699dbc01a6ddb46309a62))
* **grid:** Configure collapse on pickup and resize duration ([#686](https://github.com/MatiPl01/react-native-sortables/issues/686)) ([48d26e1](https://github.com/MatiPl01/react-native-sortables/commit/48d26e1bb7b250edecb19606c41f5591b8f05a00))
* **grid:** Keep custom handles aligned as cards resize ([#682](https://github.com/MatiPl01/react-native-sortables/issues/682)) ([b27daa6](https://github.com/MatiPl01/react-native-sortables/commit/b27daa69b9a123e5c46e45412220740eaa3b06c0))
* preserve item state across active portal copies ([#697](https://github.com/MatiPl01/react-native-sortables/issues/697)) ([0082435](https://github.com/MatiPl01/react-native-sortables/commit/0082435aa569de37784e3507a37bd58af5cb825e))
* Start drag callbacks after pointer movement ([#674](https://github.com/MatiPl01/react-native-sortables/issues/674)) ([1ca3ec4](https://github.com/MatiPl01/react-native-sortables/commit/1ca3ec451bc9bd0656eaa61a5fbf1bdfaed31b5d))


### Performance Improvements

* Memoize the gesture handler v3 drag gesture config ([#635](https://github.com/MatiPl01/react-native-sortables/issues/635)) ([17ecfd1](https://github.com/MatiPl01/react-native-sortables/commit/17ecfd14af3c0a984f951b146ba40efc826c9679))
* Reduce Grid and Flex layout work and item updates ([#678](https://github.com/MatiPl01/react-native-sortables/issues/678)) ([ac0fe85](https://github.com/MatiPl01/react-native-sortables/commit/ac0fe852ca0dab47160cb38b2b0c49bd45148a83))
* Remove work done on every frame and render for no effect ([#639](https://github.com/MatiPl01/react-native-sortables/issues/639)) ([dec965c](https://github.com/MatiPl01/react-native-sortables/commit/dec965c542154b9a1ddb4fd88cad52dbb446660c))
* Send the stable callback value to the UI runtime once per mount ([#624](https://github.com/MatiPl01/react-native-sortables/issues/624)) ([3697760](https://github.com/MatiPl01/react-native-sortables/commit/3697760780e1f10d46d62898822dc2a40623be78))
* smooth Android grid expansion and simplify drag auto-scroll ([#700](https://github.com/MatiPl01/react-native-sortables/issues/700)) ([1bb7566](https://github.com/MatiPl01/react-native-sortables/commit/1bb75668ea7c97924c795094a58f82efa6617b24))

## [1.10.1](https://github.com/MatiPl01/react-native-sortables/compare/v1.10.0...v1.10.1) (2026-09-26)


### Bug Fixes

* Stop passing useDerivedValue dependencies on native ([#614](https://github.com/MatiPl01/react-native-sortables/issues/614)) ([218c7e5](https://github.com/MatiPl01/react-native-sortables/commit/218c7e584224c5b4353aaeb014f86a1fe2d18557)), closes [#613](https://github.com/MatiPl01/react-native-sortables/issues/613)

# [1.10.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.9.4...v1.10.0) (2026-07-23)


### Bug Fixes

* Add item zIndex preserving based on the order of items ([#534](https://github.com/MatiPl01/react-native-sortables/issues/534)) ([fb0be4e](https://github.com/MatiPl01/react-native-sortables/commit/fb0be4e32f3e87d6604040527a1fcac81ffe630c)), closes [#36877](https://github.com/MatiPl01/react-native-sortables/issues/36877)
* allow scrolling the ScrollView from draggable items on web ([#574](https://github.com/MatiPl01/react-native-sortables/issues/574)) ([74879ed](https://github.com/MatiPl01/react-native-sortables/commit/74879ed8cb2bbf1337b78d82530c0032d3db0a74)), closes [#545](https://github.com/MatiPl01/react-native-sortables/issues/545)
* Balance onTouchesUp on Sortable.Touchable long press ([#594](https://github.com/MatiPl01/react-native-sortables/issues/594)) ([f977567](https://github.com/MatiPl01/react-native-sortables/commit/f9775673341d2f7b49530be0a2ab3ebbd5b69205))
* Deduplicate expo example native modules for expo-doctor ([#590](https://github.com/MatiPl01/react-native-sortables/issues/590)) ([e5af169](https://github.com/MatiPl01/react-native-sortables/commit/e5af1692ca111ed5c270535828230a7d3212aca7)), closes [#589](https://github.com/MatiPl01/react-native-sortables/issues/589)
* disable dragging for fixed-order and non-draggable handles ([#598](https://github.com/MatiPl01/react-native-sortables/issues/598)) ([8ed2e81](https://github.com/MatiPl01/react-native-sortables/commit/8ed2e813deb59f6c430b7fe6fc413083c09f2e3e))
* dragging stops after a screen is detached and re-attached (gesture-handler v3) ([#573](https://github.com/MatiPl01/react-native-sortables/issues/573)) ([c70a14f](https://github.com/MatiPl01/react-native-sortables/commit/c70a14f86055357d5c72ed9f5582ffd23472af2e)), closes [#349](https://github.com/MatiPl01/react-native-sortables/issues/349) [react-native-gesture-handler#3560](https://github.com/react-native-gesture-handler/issues/3560) [#349](https://github.com/MatiPl01/react-native-sortables/issues/349) [#349](https://github.com/MatiPl01/react-native-sortables/issues/349)
* Item can settle on another item's slot after a rapid re-order ([#591](https://github.com/MatiPl01/react-native-sortables/issues/591)) ([9d63817](https://github.com/MatiPl01/react-native-sortables/commit/9d638178b25ff7706b77caddd0c2495d57387460)), closes [#586](https://github.com/MatiPl01/react-native-sortables/issues/586)
* Item position drift on slow web container resize ([#562](https://github.com/MatiPl01/react-native-sortables/issues/562)) ([8973115](https://github.com/MatiPl01/react-native-sortables/commit/8973115ba0ed27c7143cb14e27b49083f3b8678d))
* Keep npm version from walking yarn workspaces during release ([#609](https://github.com/MatiPl01/react-native-sortables/issues/609)) ([0d8d869](https://github.com/MatiPl01/react-native-sortables/commit/0d8d86990291967fae9883599ccce42c2af5e1c1))
* Keep Sortable.Grid measurements when revealed after react-freeze ([#572](https://github.com/MatiPl01/react-native-sortables/issues/572)) ([609c73c](https://github.com/MatiPl01/react-native-sortables/commit/609c73c8227b87d2b2bac87f3bdde85b4b7aff75)), closes [#519](https://github.com/MatiPl01/react-native-sortables/issues/519) [#36877](https://github.com/MatiPl01/react-native-sortables/issues/36877)
* keep Sortable.Touchable onTouchesUp firing on web ([#596](https://github.com/MatiPl01/react-native-sortables/issues/596)) ([8529fa8](https://github.com/MatiPl01/react-native-sortables/commit/8529fa83fd3af2e0fc870162f228b3cda73cabaf)), closes [#594](https://github.com/MatiPl01/react-native-sortables/issues/594)
* Keep Sortable.Touchable tap and long press working on teleported items ([#602](https://github.com/MatiPl01/react-native-sortables/issues/602)) ([3efb111](https://github.com/MatiPl01/react-native-sortables/commit/3efb1118e1f9cab9a6aa36940d40318a571d0a8c))
* Keep teleported item in sync with collapsed content ([#595](https://github.com/MatiPl01/react-native-sortables/issues/595)) ([1fbcf9e](https://github.com/MatiPl01/react-native-sortables/commit/1fbcf9e621763a4f203b5fffe4f4a8c4b54cab77))
* New-Arch grid mount crash in the example and unrunnable expo example ([#589](https://github.com/MatiPl01/react-native-sortables/issues/589)) ([01aa1a8](https://github.com/MatiPl01/react-native-sortables/commit/01aa1a8887afab57f59488f26a530f542f07e58b))
* Respect Sortable.Flex alignItems before items are measured ([#560](https://github.com/MatiPl01/react-native-sortables/issues/560)) ([5c84117](https://github.com/MatiPl01/react-native-sortables/commit/5c84117c2e04add3aad0bb4680ba591b25d335e8)), closes [#258](https://github.com/MatiPl01/react-native-sortables/issues/258)
* Restore tap and long press on teleported items ([#599](https://github.com/MatiPl01/react-native-sortables/issues/599)) ([e73117b](https://github.com/MatiPl01/react-native-sortables/commit/e73117b4bdf27acef2bebd61484441af2f09757c))
* Sortable.Touchable crash on gesture-handler v3 (onActivate not a worklet) ([#587](https://github.com/MatiPl01/react-native-sortables/issues/587)) ([4b3007e](https://github.com/MatiPl01/react-native-sortables/commit/4b3007e964e6b31b5b97050a12aeec525d408ed5))
* Support react-native-gesture-handler 3.x types ([#553](https://github.com/MatiPl01/react-native-sortables/issues/553)) ([83754e0](https://github.com/MatiPl01/react-native-sortables/commit/83754e006b6d041a6c3869683774e76e375e61a2))
* Support react-native-reanimated 4.5 / worklets 0.10 ([#566](https://github.com/MatiPl01/react-native-sortables/issues/566)) ([828c6d6](https://github.com/MatiPl01/react-native-sortables/commit/828c6d6f86c49c1479a37c2e5550ac8815191141)), closes [/github.com/MatiPl01/react-native-sortables/issues/552#issuecomment-4634261543](https://github.com//github.com/MatiPl01/react-native-sortables/issues/552/issues/issuecomment-4634261543) [#552](https://github.com/MatiPl01/react-native-sortables/issues/552)


### Features

* Add react-native-pulsar as a top-priority haptics adapter ([#568](https://github.com/MatiPl01/react-native-sortables/issues/568)) ([642e734](https://github.com/MatiPl01/react-native-sortables/commit/642e7340f13364fd5d32ef72aa44ba1570d19e1b))
* Auto-detect expo-haptics when available ([#558](https://github.com/MatiPl01/react-native-sortables/issues/558)) ([a0d7602](https://github.com/MatiPl01/react-native-sortables/commit/a0d760281643cc2353ba87f16add15154638b05a)), closes [#554](https://github.com/MatiPl01/react-native-sortables/issues/554)
* Reverse items stacking order  ([#535](https://github.com/MatiPl01/react-native-sortables/issues/535)) ([14c7d82](https://github.com/MatiPl01/react-native-sortables/commit/14c7d82681b6ccd7ffd70ee69485e104b0fa9f44)), closes [#36877](https://github.com/MatiPl01/react-native-sortables/issues/36877)


### Performance Improvements

* Drive active item position from a single reaction ([#586](https://github.com/MatiPl01/react-native-sortables/issues/586)) ([c498091](https://github.com/MatiPl01/react-native-sortables/commit/c498091cfede5b443435fc50ce5d2f80c4df8421)), closes [#584](https://github.com/MatiPl01/react-native-sortables/issues/584)

## [1.9.4](https://github.com/MatiPl01/react-native-sortables/compare/v1.9.3...v1.9.4) (2025-11-24)


### Bug Fixes

* Expo doctor check failures ([#516](https://github.com/MatiPl01/react-native-sortables/issues/516)) ([3b11dc7](https://github.com/MatiPl01/react-native-sortables/commit/3b11dc7dbbb2b3dbe06b8c11fade24f71a77fbff))
* Webpack bundling issue caused by TurboModule import ([#522](https://github.com/MatiPl01/react-native-sortables/issues/522)) ([2c58bfd](https://github.com/MatiPl01/react-native-sortables/commit/2c58bfd51bf7bf6071a245c90247a7ba14c2d6cb))

## [1.9.3](https://github.com/MatiPl01/react-native-sortables/compare/v1.9.2...v1.9.3) (2025-10-27)


### Bug Fixes

* Entering layout animation flickering ([#509](https://github.com/MatiPl01/react-native-sortables/issues/509)) ([a088626](https://github.com/MatiPl01/react-native-sortables/commit/a08862661a89dfe21a14b6975feb97fc1fa80667))
* Fix Tried to synchronously call a non-worklet function ([#507](https://github.com/MatiPl01/react-native-sortables/issues/507)) ([8d32a45](https://github.com/MatiPl01/react-native-sortables/commit/8d32a45fe6f4b4ab2e649b1d0029159f899dd552))
* Grid layout issues on web ([#510](https://github.com/MatiPl01/react-native-sortables/issues/510)) ([dc9c3cd](https://github.com/MatiPl01/react-native-sortables/commit/dc9c3cd7cd2a03421960371d2d9a8f0e0ec7e721)), closes [#509](https://github.com/MatiPl01/react-native-sortables/issues/509)

## [1.9.2](https://github.com/MatiPl01/react-native-sortables/compare/v1.9.1...v1.9.2) (2025-09-16)


### Bug Fixes

* Remove extraneous console.log ([#496](https://github.com/MatiPl01/react-native-sortables/issues/496)) ([4dbabd9](https://github.com/MatiPl01/react-native-sortables/commit/4dbabd978307232d45f269cf5fa59fced5a0f745))

## [1.9.1](https://github.com/MatiPl01/react-native-sortables/compare/v1.9.0...v1.9.1) (2025-09-15)


### Bug Fixes

* Active item getting stuck on iOS 26 ([#494](https://github.com/MatiPl01/react-native-sortables/issues/494)) ([55b5269](https://github.com/MatiPl01/react-native-sortables/commit/55b5269f8f69ebba8cf0a8aa73b72f09b6265aeb))
* Invalid item position after release in reduced motion ([#495](https://github.com/MatiPl01/react-native-sortables/issues/495)) ([9ebee4c](https://github.com/MatiPl01/react-native-sortables/commit/9ebee4c55f42cb9dc87733dfa3155e0d4968f073))

# [1.9.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.8.0...v1.9.0) (2025-09-13)


### Bug Fixes

* A bunch of issues, like shaky scroll, invalid grid layout, added items flickering ([#463](https://github.com/MatiPl01/react-native-sortables/issues/463)) ([3b160b6](https://github.com/MatiPl01/react-native-sortables/commit/3b160b6f53ad621bf031c53a73103054a751e12e))
* Active item touch start position on Android ([#462](https://github.com/MatiPl01/react-native-sortables/issues/462)) ([7704729](https://github.com/MatiPl01/react-native-sortables/commit/7704729085269958335c3bc995fee7c80625ec71))
* Autoscroll exceeding bounds ([#473](https://github.com/MatiPl01/react-native-sortables/issues/473)) ([eddd21b](https://github.com/MatiPl01/react-native-sortables/commit/eddd21bc41241180dd8437806ef2135dec2b5eba))
* Collapsible items implementation on the web ([#485](https://github.com/MatiPl01/react-native-sortables/issues/485)) ([4d261db](https://github.com/MatiPl01/react-native-sortables/commit/4d261db3cf0737eadd8310cd7a18a8d4759e0d68))
* Collapsible items shift when size changes ([#451](https://github.com/MatiPl01/react-native-sortables/issues/451)) ([e816b6a](https://github.com/MatiPl01/react-native-sortables/commit/e816b6a293586583684f12dbe072cb21e4086d51))
* Incorrect drag start position, no item size animation when teleported ([#456](https://github.com/MatiPl01/react-native-sortables/issues/456)) ([1730fb8](https://github.com/MatiPl01/react-native-sortables/commit/1730fb88cea33a4f9b492d3d9597633fd59e087c))
* Invalid builder bob config ([#475](https://github.com/MatiPl01/react-native-sortables/issues/475)) ([11cf84a](https://github.com/MatiPl01/react-native-sortables/commit/11cf84a67789f032af4309c418c33ff0ebf69793))
* Invalid grid layout on mount ([#461](https://github.com/MatiPl01/react-native-sortables/issues/461)) ([a47ed72](https://github.com/MatiPl01/react-native-sortables/commit/a47ed7274cb4a1cf75cb8e6629442c735c47f8ce))
* onActiveItemDropped not being fired when item is touched quickly ([#449](https://github.com/MatiPl01/react-native-sortables/issues/449)) ([f66d980](https://github.com/MatiPl01/react-native-sortables/commit/f66d980b18f6a1824c57dc716936ee4ff7c143a6))
* Pre-release fixes and improvements ([#476](https://github.com/MatiPl01/react-native-sortables/issues/476)) ([736fb7b](https://github.com/MatiPl01/react-native-sortables/commit/736fb7bc5643b53e6b6ef93986e2e57c1a8792e8))
* Prevent auto scroll from over scrolling content container ([#484](https://github.com/MatiPl01/react-native-sortables/issues/484)) ([db586d7](https://github.com/MatiPl01/react-native-sortables/commit/db586d7870864b6a9dd6ca8a2aaeab4ee96dcab7)), closes [#473](https://github.com/MatiPl01/react-native-sortables/issues/473)


### Features

* Add custom shadow example to docs, clean up decoration style ([#466](https://github.com/MatiPl01/react-native-sortables/issues/466)) ([1169928](https://github.com/MatiPl01/react-native-sortables/commit/116992837c512da6b995e34f422f0d9ae1d59adc))
* Add example app build check CIs ([#480](https://github.com/MatiPl01/react-native-sortables/issues/480)) ([5ad420c](https://github.com/MatiPl01/react-native-sortables/commit/5ad420c7d65aba2249616bf00dfc824fd353218e))
* Add style property to the handle component ([#477](https://github.com/MatiPl01/react-native-sortables/issues/477)) ([28c9099](https://github.com/MatiPl01/react-native-sortables/commit/28c909923bf8bed8f21117d355a42bedf434867b))
* Better collapsible auto-scroll behavior ([#457](https://github.com/MatiPl01/react-native-sortables/issues/457)) ([2d24b14](https://github.com/MatiPl01/react-native-sortables/commit/2d24b1470416b6d0ed929bb8a8f2b747829ee185)), closes [#444](https://github.com/MatiPl01/react-native-sortables/issues/444)
* Collapsible items support ([#444](https://github.com/MatiPl01/react-native-sortables/issues/444)) ([66c03b6](https://github.com/MatiPl01/react-native-sortables/commit/66c03b6becf56b4330e20feb141e429ade61d63c))
* Data provider ([#472](https://github.com/MatiPl01/react-native-sortables/issues/472)) ([5dc34b6](https://github.com/MatiPl01/react-native-sortables/commit/5dc34b65c6682bfc6a9de5a8718d996c0d36202b))
* Improved teleported items behavior ([#452](https://github.com/MatiPl01/react-native-sortables/issues/452)) ([72dadef](https://github.com/MatiPl01/react-native-sortables/commit/72dadefb22294c0effc24cc8422c2e8d40fd9062))
* Make layout update in sync with positions change on grid columns change ([#441](https://github.com/MatiPl01/react-native-sortables/issues/441)) ([ef37d8c](https://github.com/MatiPl01/react-native-sortables/commit/ef37d8ce11ccfaa3a50db04592dddaa5c34b0cb5))
* New auto scroll implementation ([#454](https://github.com/MatiPl01/react-native-sortables/issues/454)) ([c4facec](https://github.com/MatiPl01/react-native-sortables/commit/c4facec6e5a61f29a91b38435d95e13570571a17)), closes [#285](https://github.com/MatiPl01/react-native-sortables/issues/285) [#453](https://github.com/MatiPl01/react-native-sortables/issues/453) [#285](https://github.com/MatiPl01/react-native-sortables/issues/285)


### Performance Improvements

* Optimize rerenders caused by inlined callbacks, clean up drag state management ([#474](https://github.com/MatiPl01/react-native-sortables/issues/474)) ([f5e3c89](https://github.com/MatiPl01/react-native-sortables/commit/f5e3c89ab64b68b5390a22651d7c21061710fda1))
* Reduce the number of layout calculations ([#442](https://github.com/MatiPl01/react-native-sortables/issues/442)) ([f9c9875](https://github.com/MatiPl01/react-native-sortables/commit/f9c9875d68e74c80f1e2ba7b26ef671f3f4c8612))

# [1.8.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.7.1...v1.8.0) (2025-07-29)


### Bug Fixes

* Allow disabling default layer provider ([#424](https://github.com/MatiPl01/react-native-sortables/issues/424)) ([ded5c92](https://github.com/MatiPl01/react-native-sortables/commit/ded5c92abd78a3071a59d43fe5fc9f48d296d9be)), closes [#417](https://github.com/MatiPl01/react-native-sortables/issues/417) [#36877](https://github.com/MatiPl01/react-native-sortables/issues/36877)
* Buggy grid swapping in some edge cases ([#414](https://github.com/MatiPl01/react-native-sortables/issues/414)) ([3617f86](https://github.com/MatiPl01/react-native-sortables/commit/3617f8630d80595c986a14e0aa36775226105f56))
* DragProvider drag end index assignment ([#411](https://github.com/MatiPl01/react-native-sortables/issues/411)) ([69ad8a6](https://github.com/MatiPl01/react-native-sortables/commit/69ad8a612b1797d7ca4c043ee9fe1561b4f5befc))
* Hiding of the sortable item when teleported ([#436](https://github.com/MatiPl01/react-native-sortables/issues/436)) ([4c3796f](https://github.com/MatiPl01/react-native-sortables/commit/4c3796fcc8301b07ec5aa7c4c7fc16f83fd14969))
* Invalid flex container height on initial render and other small issues ([#437](https://github.com/MatiPl01/react-native-sortables/issues/437)) ([48e905b](https://github.com/MatiPl01/react-native-sortables/commit/48e905bb0403a262466682728e704e223d3708a1))
* Invalid ScrollView position on input focus ([#431](https://github.com/MatiPl01/react-native-sortables/issues/431)) ([2693234](https://github.com/MatiPl01/react-native-sortables/commit/26932348587b932d4d4848ec346645483771d6c3)), closes [#ef4444](https://github.com/MatiPl01/react-native-sortables/issues/ef4444)
* Long drop duration reordering issues ([#406](https://github.com/MatiPl01/react-native-sortables/issues/406)) ([ace7037](https://github.com/MatiPl01/react-native-sortables/commit/ace7037eba178079fa6866d4cc510fe7c1e6f087))
* Multiple minor improvements ([#439](https://github.com/MatiPl01/react-native-sortables/issues/439)) ([f9d83e3](https://github.com/MatiPl01/react-native-sortables/commit/f9d83e3fec175529a3ca818c7aacb24aff438ed6))
* Paper flickering and positioning issues ([#426](https://github.com/MatiPl01/react-native-sortables/issues/426)) ([744e291](https://github.com/MatiPl01/react-native-sortables/commit/744e291e72753416f2cc9ffbe24835d66b174d7f))
* Teleported active item flickering ([#405](https://github.com/MatiPl01/react-native-sortables/issues/405)) ([1413af2](https://github.com/MatiPl01/react-native-sortables/commit/1413af2368e4e8b4a2a77376c26cf5165ba3436a))


### Features

* Base multi zone provider ([#409](https://github.com/MatiPl01/react-native-sortables/issues/409)) ([56f0ef3](https://github.com/MatiPl01/react-native-sortables/commit/56f0ef3c7f9e9f01d58450e3d21cd8a9bf8a6971))
* Base zone with event callbacks ([#413](https://github.com/MatiPl01/react-native-sortables/issues/413)) ([e51ca61](https://github.com/MatiPl01/react-native-sortables/commit/e51ca61a7dd68b9d323c3c8fb0159281583ebad9))
* Fixed items support in sortable flex ([#416](https://github.com/MatiPl01/react-native-sortables/issues/416)) ([1d23fcc](https://github.com/MatiPl01/react-native-sortables/commit/1d23fcc107673b0cba19008495809964349e64b3)), closes [#374](https://github.com/MatiPl01/react-native-sortables/issues/374)
* Max overscroll settings ([#423](https://github.com/MatiPl01/react-native-sortables/issues/423)) ([167dc4e](https://github.com/MatiPl01/react-native-sortables/commit/167dc4e0b9a19fa0aa2ca42e41e8ba92a9d318f9)), closes [#419](https://github.com/MatiPl01/react-native-sortables/issues/419)
* Separate controlled item dimensions from measured dimensions ([#433](https://github.com/MatiPl01/react-native-sortables/issues/433)) ([cad95e5](https://github.com/MatiPl01/react-native-sortables/commit/cad95e5094c9a44f20a2bb87cd7775382f685129))


### Performance Improvements

* Merge item decoration styles with position styles ([#407](https://github.com/MatiPl01/react-native-sortables/issues/407)) ([5066edd](https://github.com/MatiPl01/react-native-sortables/commit/5066edd181be955f2c07191914d95b1b754a02da))
* More performant items reordering ([#435](https://github.com/MatiPl01/react-native-sortables/issues/435)) ([be78141](https://github.com/MatiPl01/react-native-sortables/commit/be78141c3a58e7ad2ec3a31b8313efa571060f37))
* Reduce the number of unnecessary onLayout calls ([#434](https://github.com/MatiPl01/react-native-sortables/issues/434)) ([ce56159](https://github.com/MatiPl01/react-native-sortables/commit/ce56159dc324c443f531f9f7b59ab495ede9973f)), closes [#431](https://github.com/MatiPl01/react-native-sortables/issues/431)
* Replace useSharedValue with useMutableValue ([#408](https://github.com/MatiPl01/react-native-sortables/issues/408)) ([6994c7a](https://github.com/MatiPl01/react-native-sortables/commit/6994c7ae2a8dfc222e19e7da8e7240b9a7f318b3))

## [1.7.1](https://github.com/MatiPl01/react-native-sortables/compare/v1.7.0...v1.7.1) (2025-06-16)

### Bug Fixes

- Flex layout issues ([#400](https://github.com/MatiPl01/react-native-sortables/issues/400)) ([891c0b3](https://github.com/MatiPl01/react-native-sortables/commit/891c0b385ed779b7548cdd8da029e09ea8cde61a))
- Flex layout with custom alignmnets on web ([#401](https://github.com/MatiPl01/react-native-sortables/issues/401)) ([a74cb4b](https://github.com/MatiPl01/react-native-sortables/commit/a74cb4b313bc60125b27d62e39567940dccaf52d))
- Invalid items animation on screen change ([#396](https://github.com/MatiPl01/react-native-sortables/issues/396)) ([3262064](https://github.com/MatiPl01/react-native-sortables/commit/3262064207d63ca3a251b15df685f6ffe358a4d2))
- Items not animated before `sortEnabled` is set to `true` ([#398](https://github.com/MatiPl01/react-native-sortables/issues/398)) ([5ff360c](https://github.com/MatiPl01/react-native-sortables/commit/5ff360c765fcbf72feef260eb779e1e1456c0216))
- Multi touch flickering issue ([#392](https://github.com/MatiPl01/react-native-sortables/issues/392)) ([6427c8d](https://github.com/MatiPl01/react-native-sortables/commit/6427c8dc370f20362facf945fa34af2e5a5c4585))

# [1.7.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.6.0...v1.7.0) (2025-05-26)

### Bug Fixes

- Invalid call to gesture manager when item is no longer available ([#385](https://github.com/MatiPl01/react-native-sortables/issues/385)) ([5e5e1ca](https://github.com/MatiPl01/react-native-sortables/commit/5e5e1ca9cb7e93d3b4707e185c9bb30d0afd6de7))
- Invalid custom handle measurement ([#384](https://github.com/MatiPl01/react-native-sortables/issues/384)) ([ad03d2b](https://github.com/MatiPl01/react-native-sortables/commit/ad03d2b7e970f57583e15e6cce9b3424b1ec220b)), closes [#377](https://github.com/MatiPl01/react-native-sortables/issues/377)
- onPress not fired when activation delay is low ([#377](https://github.com/MatiPl01/react-native-sortables/issues/377)) ([07065b5](https://github.com/MatiPl01/react-native-sortables/commit/07065b527f23637dfd3dd96401490dc0b89e4f96)), closes [#375](https://github.com/MatiPl01/react-native-sortables/issues/375)
- Order change callback invalid keyToIndex and shadow color interpolation ([#380](https://github.com/MatiPl01/react-native-sortables/issues/380)) ([c0b3c03](https://github.com/MatiPl01/react-native-sortables/commit/c0b3c0351f6837f9b9688dfc387247be10b145bc))
- Stop passing excessive data to the item context ([#383](https://github.com/MatiPl01/react-native-sortables/issues/383)) ([0b466ac](https://github.com/MatiPl01/react-native-sortables/commit/0b466aca7434327e4acd81f941b4f5dd80e1c02d))

### Features

- Active item dropped callback, more props in drag start callback ([#381](https://github.com/MatiPl01/react-native-sortables/issues/381)) ([ef6e6cd](https://github.com/MatiPl01/react-native-sortables/commit/ef6e6cd84e1df65b7690c57d6fa8af13160b77aa))
- Add keyToIndex and indexToKey to the item context ([#379](https://github.com/MatiPl01/react-native-sortables/issues/379)) ([9166043](https://github.com/MatiPl01/react-native-sortables/commit/91660436ace23d988c2ab83fb51d8b932cd3bffe))
- Add more params to the item drop callback ([#382](https://github.com/MatiPl01/react-native-sortables/issues/382)) ([36fe591](https://github.com/MatiPl01/react-native-sortables/commit/36fe59171e9fb58d3a1e6d63f7fd0000ffd4cf38))
- Add more touch events to the touchable ([#378](https://github.com/MatiPl01/react-native-sortables/issues/378)) ([c60500f](https://github.com/MatiPl01/react-native-sortables/commit/c60500fb0c3be27325c8b91a6f42c9237cf72d6f))

# [1.6.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.5.2...v1.6.0) (2025-04-27)

### Bug Fixes

- Column and row count issues ([#354](https://github.com/MatiPl01/react-native-sortables/issues/354)) ([dd3143e](https://github.com/MatiPl01/react-native-sortables/commit/dd3143e37cabbfa6be8112824f3d5c87eea32a44))

### Features

- Customizable dimensions animation type - layout and worklet ([#355](https://github.com/MatiPl01/react-native-sortables/issues/355)) ([1d06c6f](https://github.com/MatiPl01/react-native-sortables/commit/1d06c6f5394d5aaa1b8659043a611888bc46236e))
- Item context and docs ([#363](https://github.com/MatiPl01/react-native-sortables/issues/363)) ([ae212ba](https://github.com/MatiPl01/react-native-sortables/commit/ae212ba9004dc32cbcde36a7bbb5883f7646fd83))

## [1.5.2](https://github.com/MatiPl01/react-native-sortables/compare/v1.5.1...v1.5.2) (2025-04-14)

### Bug Fixes

- Numeric precision error in flex grouping ([#347](https://github.com/MatiPl01/react-native-sortables/issues/347)) ([b9cfd65](https://github.com/MatiPl01/react-native-sortables/commit/b9cfd65e13852ba6cf574aef7c37ffa10643afd8)), closes [#f3f4f6](https://github.com/MatiPl01/react-native-sortables/issues/f3f4f6) [#1f2021](https://github.com/MatiPl01/react-native-sortables/issues/1f2021) [#007](https://github.com/MatiPl01/react-native-sortables/issues/007)
- Sortables not working on web when commonjs format is used ([#348](https://github.com/MatiPl01/react-native-sortables/issues/348)) ([50710a1](https://github.com/MatiPl01/react-native-sortables/commit/50710a19c7b249880e459737fc649c36b6023da5))

## [1.5.1](https://github.com/MatiPl01/react-native-sortables/compare/v1.5.0...v1.5.1) (2025-04-01)

### Bug Fixes

- Remove react-native-builder-bob patch ([#339](https://github.com/MatiPl01/react-native-sortables/issues/339)) ([32ae8c6](https://github.com/MatiPl01/react-native-sortables/commit/32ae8c63753dc1dfc0404439d929afb84703bf0a))

# [1.5.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.4.0...v1.5.0) (2025-03-31)

### Bug Fixes

- Active portal not working on Android ([#330](https://github.com/MatiPl01/react-native-sortables/issues/330)) ([0edd622](https://github.com/MatiPl01/react-native-sortables/commit/0edd6227797fe8d2ab25964c4e1444ce6d573ca3))
- Data change example animated height conflicting with layout transition ([#333](https://github.com/MatiPl01/react-native-sortables/issues/333)) ([d8f95bd](https://github.com/MatiPl01/react-native-sortables/commit/d8f95bda2b53ad989fdadec30cb47eb01ca1a5a3))
- Drag end callback invalid data array ([#332](https://github.com/MatiPl01/react-native-sortables/issues/332)) ([e5fe29b](https://github.com/MatiPl01/react-native-sortables/commit/e5fe29bc9a277ca6f91c7dd6e316d15f331daca0))
- fade drop indicator on snap ([#323](https://github.com/MatiPl01/react-native-sortables/issues/323)) ([3178583](https://github.com/MatiPl01/react-native-sortables/commit/31785839840c340cc9ed0428c541bb1aab5761b1))

### Features

- Add a possibility to enable or disable the portal provider ([#331](https://github.com/MatiPl01/react-native-sortables/issues/331)) ([5526e29](https://github.com/MatiPl01/react-native-sortables/commit/5526e296b8ea8e36e1f99e642c2d83f65a51adae))
- Delayed absolute layout initialization before sorting is enabled for the first time ([#329](https://github.com/MatiPl01/react-native-sortables/issues/329)) ([57668f7](https://github.com/MatiPl01/react-native-sortables/commit/57668f712238f695fd24f066dd2b2288b4cf83fa))
- onDragMove prop ([#324](https://github.com/MatiPl01/react-native-sortables/issues/324)) ([98a9e9d](https://github.com/MatiPl01/react-native-sortables/commit/98a9e9d19c67c6f3b4506bfa5fc6dbf231a9c8f5))
- Smart drag callbacks handling on UI or JS thread ([#326](https://github.com/MatiPl01/react-native-sortables/issues/326)) ([f53f5d7](https://github.com/MatiPl01/react-native-sortables/commit/f53f5d7862cc938e6b944be205f11d1c9f40310e))

# [1.4.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.3.2...v1.4.0) (2025-03-23)

### Bug Fixes

- Active item portal provider on web ([#312](https://github.com/MatiPl01/react-native-sortables/issues/312)) ([d9660d2](https://github.com/MatiPl01/react-native-sortables/commit/d9660d2bb444c5338b9c40a75462aa8c424295f6))
- Default keyExtractor behavior for numeric values ([#301](https://github.com/MatiPl01/react-native-sortables/issues/301)) ([d7cf171](https://github.com/MatiPl01/react-native-sortables/commit/d7cf171314187c0c173e7b70d6472beb325f1562))
- Flex ordering after recent changes ([#313](https://github.com/MatiPl01/react-native-sortables/issues/313)) ([9df1fa5](https://github.com/MatiPl01/react-native-sortables/commit/9df1fa540ee3ce7401171c5ac113467394bfadeb)), closes [#310](https://github.com/MatiPl01/react-native-sortables/issues/310)
- onPress not working after disabling drag ([#307](https://github.com/MatiPl01/react-native-sortables/issues/307)) ([d1cbdc9](https://github.com/MatiPl01/react-native-sortables/commit/d1cbdc9120e92e7b3987655ea1b6702432d60116)), closes [#306](https://github.com/MatiPl01/react-native-sortables/issues/306)

### Features

- Active item portal to render item over all other content ([#299](https://github.com/MatiPl01/react-native-sortables/issues/299)) ([ecfe289](https://github.com/MatiPl01/react-native-sortables/commit/ecfe28943bbffcd26f9964e775271a25df7b0d64))
- Fixed items support for Sortable.Grid ([#310](https://github.com/MatiPl01/react-native-sortables/issues/310)) ([d0cb59e](https://github.com/MatiPl01/react-native-sortables/commit/d0cb59efaf2f82cbf6fdc0fb6d9a9a9497361e8e)), closes [#305](https://github.com/MatiPl01/react-native-sortables/issues/305) [#999](https://github.com/MatiPl01/react-native-sortables/issues/999)

## [1.3.2](https://github.com/MatiPl01/react-native-sortables/compare/v1.3.1...v1.3.2) (2025-03-05)

### Bug Fixes

- Add missing changes after deps upgrade, fix example app issues ([#288](https://github.com/MatiPl01/react-native-sortables/issues/288)) ([f4ca42c](https://github.com/MatiPl01/react-native-sortables/commit/f4ca42c0eeb15ec8103a80ca5d915f5d4562d330))
- Android crashes on gesture failure, horizontal scrollable issues ([#294](https://github.com/MatiPl01/react-native-sortables/issues/294)) ([ef3e39f](https://github.com/MatiPl01/react-native-sortables/commit/ef3e39fea5279aa21e890428aa024c608eadba52)), closes [#291](https://github.com/MatiPl01/react-native-sortables/issues/291)

## [1.3.1](https://github.com/MatiPl01/react-native-sortables/compare/v1.3.0...v1.3.1) (2025-02-26)

### Bug Fixes

- Invalid fromIndex in onDragEnd callback ([#284](https://github.com/MatiPl01/react-native-sortables/issues/284)) ([8ac4ea3](https://github.com/MatiPl01/react-native-sortables/commit/8ac4ea337ae5fad53594a72a9adc2603b4ffd2e2))

# [1.3.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.2.1...v1.3.0) (2025-02-26)

### Bug Fixes

- Incorrect touch position measurement in modals ([#282](https://github.com/MatiPl01/react-native-sortables/issues/282)) ([c67ee84](https://github.com/MatiPl01/react-native-sortables/commit/c67ee84725ba6a8e96b60ae07e875d196d479484))
- Quick fix for added item flickering ([#275](https://github.com/MatiPl01/react-native-sortables/issues/275)) ([286cac2](https://github.com/MatiPl01/react-native-sortables/commit/286cac2ebf9f0e0c34a13316eda915598a4831ba))
- Some flex reordering issues ([#224](https://github.com/MatiPl01/react-native-sortables/issues/224)) ([54ac234](https://github.com/MatiPl01/react-native-sortables/commit/54ac23408fe561c23020d38ff549fc7161c51f9c))

### Features

- Add horizontal direction support to the Sortable Grid ([#277](https://github.com/MatiPl01/react-native-sortables/issues/277)) ([8706955](https://github.com/MatiPl01/react-native-sortables/commit/8706955254962951aa49e9aed75950b94c2552f3))
- Container overflow customization ([#278](https://github.com/MatiPl01/react-native-sortables/issues/278)) ([fb6de0f](https://github.com/MatiPl01/react-native-sortables/commit/fb6de0fe63fd369282d4e7c7173e9d1236fe93e0))
- Customizable reorder trigger origin ([#274](https://github.com/MatiPl01/react-native-sortables/issues/274)) ([21a23ce](https://github.com/MatiPl01/react-native-sortables/commit/21a23ce4cf3246bee5710e15263f48cb9e866a31))
- Implement better grid reordering ([#280](https://github.com/MatiPl01/react-native-sortables/issues/280)) ([c7e5daf](https://github.com/MatiPl01/react-native-sortables/commit/c7e5dafaec90bd85ddf38741ba239aaab282b91a))

## [1.2.1](https://github.com/MatiPl01/react-native-sortables/compare/v1.2.0...v1.2.1) (2025-02-19)

### Bug Fixes

- Don't skip entering and exiting animations on user's views, improve layout animations docs ([#271](https://github.com/MatiPl01/react-native-sortables/issues/271)) ([464756a](https://github.com/MatiPl01/react-native-sortables/commit/464756a0b0b27931e52f631b224111ef07117180))
- Items stacking issue ([#273](https://github.com/MatiPl01/react-native-sortables/issues/273)) ([3fa07c6](https://github.com/MatiPl01/react-native-sortables/commit/3fa07c60f551676c6d8016a84ee77c6a2dbc82ab)), closes [#270](https://github.com/MatiPl01/react-native-sortables/issues/270) [#272](https://github.com/MatiPl01/react-native-sortables/issues/272)

# [1.2.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.1.1...v1.2.0) (2025-02-17)

### Bug Fixes

- Flex layout flickering, lower drag fail offset ([#258](https://github.com/MatiPl01/react-native-sortables/issues/258)) ([3d381a3](https://github.com/MatiPl01/react-native-sortables/commit/3d381a3ba32d45ceaabc4826fec166136dac6e9a))
- Invalid item activation on iOS Fabric after container scroll ([#266](https://github.com/MatiPl01/react-native-sortables/issues/266)) ([3ae207d](https://github.com/MatiPl01/react-native-sortables/commit/3ae207d9ff822a552f65c900712efbc8c4d730a3))
- Remaining web implementation issues ([#247](https://github.com/MatiPl01/react-native-sortables/issues/247)) ([d48820b](https://github.com/MatiPl01/react-native-sortables/commit/d48820b36babbbd8c7351937ebf54283ae01daf4))
- Sortable flex fragment children ([#265](https://github.com/MatiPl01/react-native-sortables/issues/265)) ([4352be9](https://github.com/MatiPl01/react-native-sortables/commit/4352be97f919be71e7613bc91084386d69a43220)), closes [#36877](https://github.com/MatiPl01/react-native-sortables/issues/36877)
- Sortable flex sizing in horizontal scrollable ([#259](https://github.com/MatiPl01/react-native-sortables/issues/259)) ([468baeb](https://github.com/MatiPl01/react-native-sortables/commit/468baeb5245cc33c3480a8fa97bb6be4f70256a8)), closes [#257](https://github.com/MatiPl01/react-native-sortables/issues/257)
- Web flex layout and mobile drop animation issues ([#250](https://github.com/MatiPl01/react-native-sortables/issues/250)) ([c2dc5aa](https://github.com/MatiPl01/react-native-sortables/commit/c2dc5aa23e84c5f916615064a6d0e2dcaaaa89ad))
- Web sortables resizing and drop animation on web, change to absolute layout on Android ([#267](https://github.com/MatiPl01/react-native-sortables/issues/267)) ([44d66db](https://github.com/MatiPl01/react-native-sortables/commit/44d66db6698e99354e542962fffca7eb75df328b))

### Features

- Add a possibility to disable layout transition on item addition/removal ([#262](https://github.com/MatiPl01/react-native-sortables/issues/262)) ([385b196](https://github.com/MatiPl01/react-native-sortables/commit/385b196798096383841ef87cf1dd4ca8991826f1)), closes [#36877](https://github.com/MatiPl01/react-native-sortables/issues/36877)
- Custom drag handle, better drag gesture handling ([#246](https://github.com/MatiPl01/react-native-sortables/issues/246)) ([0bbedff](https://github.com/MatiPl01/react-native-sortables/commit/0bbedfff0991288ceaa016431daa534c1f5127e0))
- Expose layout transition prop ([#256](https://github.com/MatiPl01/react-native-sortables/issues/256)) ([df109fa](https://github.com/MatiPl01/react-native-sortables/commit/df109fa4f31e967e77fe76a1a7ccb937eff081e6))
- Horizontal auto scroll and horizontal parent scrollables support ([#257](https://github.com/MatiPl01/react-native-sortables/issues/257)) ([538d99b](https://github.com/MatiPl01/react-native-sortables/commit/538d99bb352fc9179e395ee1d1a166536ec15ba2)), closes [#244](https://github.com/MatiPl01/react-native-sortables/issues/244)
- OverDrag disabling per direction ([#252](https://github.com/MatiPl01/react-native-sortables/issues/252)) ([c239fa3](https://github.com/MatiPl01/react-native-sortables/commit/c239fa3183fa68b954025dbd3db068b2cb7712bb)), closes [#249](https://github.com/MatiPl01/react-native-sortables/issues/249)
- Possibility to disable container overflow by the dragged item ([#249](https://github.com/MatiPl01/react-native-sortables/issues/249)) ([57cdab6](https://github.com/MatiPl01/react-native-sortables/commit/57cdab616119a889a23eefb9c5e9411788c5b154))

## [1.1.1](https://github.com/MatiPl01/react-native-sortables/compare/v1.1.0...v1.1.1) (2025-02-05)

### Bug Fixes

- Animated sortable container height not working ([#243](https://github.com/MatiPl01/react-native-sortables/issues/243)) ([d4034d6](https://github.com/MatiPl01/react-native-sortables/commit/d4034d60f31bf3f19e44492a9810e1d51bfcd731))

# [1.1.0](https://github.com/MatiPl01/react-native-sortables/compare/v1.0.0...v1.1.0) (2025-02-03)

### Bug Fixes

- A bunch of small issues I noticed ([#225](https://github.com/MatiPl01/react-native-sortables/issues/225)) ([fe329bd](https://github.com/MatiPl01/react-native-sortables/commit/fe329bd9c84f4e60a884ee71eb2d72455e9a1f41))
- Base web-example app issues ([#217](https://github.com/MatiPl01/react-native-sortables/issues/217)) ([4d30f24](https://github.com/MatiPl01/react-native-sortables/commit/4d30f24a306720781bc84be5a3131797eba29136))
- Crash when haptic feedback is not installed in expo managed app ([#231](https://github.com/MatiPl01/react-native-sortables/issues/231)) ([fd39c71](https://github.com/MatiPl01/react-native-sortables/commit/fd39c71fb1793124d3d9fb0bdc7c1387274e21b1)), closes [#227](https://github.com/MatiPl01/react-native-sortables/issues/227)
- Invalid layout on web when visibility of sortable changes ([#235](https://github.com/MatiPl01/react-native-sortables/issues/235)) ([fdd750b](https://github.com/MatiPl01/react-native-sortables/commit/fdd750bcae373c64a6290549a392677c3f0b3af1))
- Major implementation issues ([#234](https://github.com/MatiPl01/react-native-sortables/issues/234)) ([fdb8cbd](https://github.com/MatiPl01/react-native-sortables/commit/fdb8cbdc1cedc008897857f300ddea782ea4b3cb))
- View drop animation on native after adding shouldAnimateLayout ([#237](https://github.com/MatiPl01/react-native-sortables/issues/237)) ([3b78f83](https://github.com/MatiPl01/react-native-sortables/commit/3b78f830bebf7b07ace62add856db8cafe7aad0c))

### Features

- Add missing sortEnabled props in docs, allow to pass shared value ([#222](https://github.com/MatiPl01/react-native-sortables/issues/222)) ([d5b3380](https://github.com/MatiPl01/react-native-sortables/commit/d5b33808fcc7a526d2de7804ade55227fb588032)), closes [#220](https://github.com/MatiPl01/react-native-sortables/issues/220)
- Make drag activation timings and drop animation duration customizable ([#226](https://github.com/MatiPl01/react-native-sortables/issues/226)) ([dac417e](https://github.com/MatiPl01/react-native-sortables/commit/dac417e931f83ed223bd3ba0c6a437e6ee201078))
- Web example app ([#214](https://github.com/MatiPl01/react-native-sortables/issues/214)) ([1fd05d3](https://github.com/MatiPl01/react-native-sortables/commit/1fd05d393f8085a220352d508d752106b57fba19))

# 1.0.0 (2025-01-29)

### Bug Fixes

- Absolute flex layout (also reverse) calculation issues, restore paddings support ([#185](https://github.com/MatiPl01/react-native-sortables/issues/185)) ([8b120b3](https://github.com/MatiPl01/react-native-sortables/commit/8b120b3795458efd0b022ef023b95d00cf0a6630))
- Animation of items added to the sortable component ([#200](https://github.com/MatiPl01/react-native-sortables/issues/200)) ([aa8e21c](https://github.com/MatiPl01/react-native-sortables/commit/aa8e21c1a3bf7b2a99c4bb18bea5c1d4f5cbed45)), closes [#196](https://github.com/MatiPl01/react-native-sortables/issues/196)
- Auto scroll infinite updates issue ([#111](https://github.com/MatiPl01/react-native-sortables/issues/111)) ([91b90c2](https://github.com/MatiPl01/react-native-sortables/commit/91b90c2b56961df7d9fb8cfdd1db1b4a43f8f8dc))
- Auto scroll not working when item is not dragged ([#56](https://github.com/MatiPl01/react-native-sortables/issues/56)) ([6375847](https://github.com/MatiPl01/react-native-sortables/commit/63758475f516e8c90ca66a9eda5536ad31781a05))
- Circular dependencies ([#178](https://github.com/MatiPl01/react-native-sortables/issues/178)) ([767ddb0](https://github.com/MatiPl01/react-native-sortables/commit/767ddb0ae28bc0e9d12497425eb81405c9d05df0))
- Column flex layout, add layout example screen ([#180](https://github.com/MatiPl01/react-native-sortables/issues/180)) ([dd321c6](https://github.com/MatiPl01/react-native-sortables/commit/dd321c633697e0cef508a29af0306e971343c90b))
- Don't trigger press animation when sorting is disabled ([#168](https://github.com/MatiPl01/react-native-sortables/issues/168)) ([b6737d0](https://github.com/MatiPl01/react-native-sortables/commit/b6737d04bdecd766586ea983fde532e2f6cd96ac))
- Drop indicator dimensions and position ([#97](https://github.com/MatiPl01/react-native-sortables/issues/97)) ([d86b4e1](https://github.com/MatiPl01/react-native-sortables/commit/d86b4e1189a5de2ae2f26f34650bc36dc8bb386b)), closes [#82](https://github.com/MatiPl01/react-native-sortables/issues/82)
- Example app screen flickering caused by safe area ([#25](https://github.com/MatiPl01/react-native-sortables/issues/25)) ([371aef5](https://github.com/MatiPl01/react-native-sortables/commit/371aef5c0cf09b475c949f30174d28dc52c02a6c))
- **eslint:** Fix eslint config by downgrading to v8 ([#3](https://github.com/MatiPl01/react-native-sortables/issues/3)) ([ad1f2ac](https://github.com/MatiPl01/react-native-sortables/commit/ad1f2ac9b9f0b1d2baadb394d77987358321aaef))
- Fix flex ordering for flex with alignment, prepare for release ([#206](https://github.com/MatiPl01/react-native-sortables/issues/206)) ([e83e53a](https://github.com/MatiPl01/react-native-sortables/commit/e83e53aff92dd0e0cfbb7d374514a3dfe93a5a29))
- Incorrect auto scroll bounds when container measurements were outdated ([#173](https://github.com/MatiPl01/react-native-sortables/issues/173)) ([2e4edca](https://github.com/MatiPl01/react-native-sortables/commit/2e4edca9ad10676ed3a343862db07265652a90c1))
- Initial render flickering and content overflow ([#89](https://github.com/MatiPl01/react-native-sortables/issues/89)) ([b6f0e1f](https://github.com/MatiPl01/react-native-sortables/commit/b6f0e1f3af93462903b07054a7003e4135f0fbca))
- Item overlapping issue ([#76](https://github.com/MatiPl01/react-native-sortables/issues/76)) ([9483b79](https://github.com/MatiPl01/react-native-sortables/commit/9483b795cf8fe8e428be89741ac6080caa4bc8cc))
- Item removal and grid layout calculation ([#161](https://github.com/MatiPl01/react-native-sortables/issues/161)) ([a1cbcd9](https://github.com/MatiPl01/react-native-sortables/commit/a1cbcd97be71de3f07a212003e7f0c35449cbbd1))
- Package path in the release workflow ([#207](https://github.com/MatiPl01/react-native-sortables/issues/207)) ([6cf7e0c](https://github.com/MatiPl01/react-native-sortables/commit/6cf7e0c4a02f864d743fc4cbfde06b825a82d434))
- Pan gesture being beginning but not being activated on iOS ([#114](https://github.com/MatiPl01/react-native-sortables/issues/114)) ([a932cc8](https://github.com/MatiPl01/react-native-sortables/commit/a932cc8e81b2bab4ff1852273064f4a080ec295a))
- Reanimated iOS and Android crashes by bumping version ([#99](https://github.com/MatiPl01/react-native-sortables/issues/99)) ([5b4b2bd](https://github.com/MatiPl01/react-native-sortables/commit/5b4b2bda134dd2d3ce7582d57e200fec76ea9b50))
- Release workflow working directory ([#208](https://github.com/MatiPl01/react-native-sortables/issues/208)) ([09660d3](https://github.com/MatiPl01/react-native-sortables/commit/09660d342f91efc4a2959e0f7c8da1562ff4ea30))
- Require cycle ([#75](https://github.com/MatiPl01/react-native-sortables/issues/75)) ([388bfc3](https://github.com/MatiPl01/react-native-sortables/commit/388bfc380934021215dc31af0fc59ac6e2d426c5))
- Reverse flex ordering and flex debug box ([#203](https://github.com/MatiPl01/react-native-sortables/issues/203)) ([e2012ac](https://github.com/MatiPl01/react-native-sortables/commit/e2012accc4ff999fefa61fb56f66f437b7240808))
- Semantic release setup ([#67](https://github.com/MatiPl01/react-native-sortables/issues/67)) ([3eb70df](https://github.com/MatiPl01/react-native-sortables/commit/3eb70df924dc9b943afd52559b11a4a4094a27d9))
- Set npm registry in publishConfig ([#210](https://github.com/MatiPl01/react-native-sortables/issues/210)) ([5f77a6a](https://github.com/MatiPl01/react-native-sortables/commit/5f77a6a072cf34291b29c97e67ca24b9ec75d9c9))
- Smaller and bigger issues ([#176](https://github.com/MatiPl01/react-native-sortables/issues/176)) ([85c01f4](https://github.com/MatiPl01/react-native-sortables/commit/85c01f471e00edb35055fccfebc766e4651f861e))
- SortableFlex items overflowing parent container ([#123](https://github.com/MatiPl01/react-native-sortables/issues/123)) ([d37092b](https://github.com/MatiPl01/react-native-sortables/commit/d37092baf06100e3269576ab871e1f50b59c2beb))
- Transition from relative to absolute flex layout ([#150](https://github.com/MatiPl01/react-native-sortables/issues/150)) ([3740542](https://github.com/MatiPl01/react-native-sortables/commit/374054222069ab934b2de9810d1323213b4bc960))
- Unmounted view measurements on the UI thread showing warnings ([#110](https://github.com/MatiPl01/react-native-sortables/issues/110)) ([d21dabc](https://github.com/MatiPl01/react-native-sortables/commit/d21dabc04864d2949e2a1912e05da36634f93bf6))

### Features

- Absolute flex layout items positioning ([#8](https://github.com/MatiPl01/react-native-sortables/issues/8)) ([c8affc6](https://github.com/MatiPl01/react-native-sortables/commit/c8affc6712b29b776992c7be3fa1b58c47f8435a))
- Active item decoration ([#13](https://github.com/MatiPl01/react-native-sortables/issues/13)) ([6b1f325](https://github.com/MatiPl01/react-native-sortables/commit/6b1f32597732ecf3cb5088254002b6769bc3da1a))
- Active item drop indicator ([#48](https://github.com/MatiPl01/react-native-sortables/issues/48)) ([6da6295](https://github.com/MatiPl01/react-native-sortables/commit/6da6295f972b007b5a18f3072a37324fea2dce19))
- Active item snapping to finger ([#79](https://github.com/MatiPl01/react-native-sortables/issues/79)) ([2fa839d](https://github.com/MatiPl01/react-native-sortables/commit/2fa839d87e8572a90b17358460df53b3c312df90))
- Add callback functions called on drag state or order changes ([#70](https://github.com/MatiPl01/react-native-sortables/issues/70)) ([4605697](https://github.com/MatiPl01/react-native-sortables/commit/4605697c5c2d2412bea0902fa5111895124e137e))
- Add drag context provider ([#10](https://github.com/MatiPl01/react-native-sortables/issues/10)) ([134e727](https://github.com/MatiPl01/react-native-sortables/commit/134e7279d4f586de336261184f1286b773c4bbc7))
- Add drop indicator examples in the example app ([#96](https://github.com/MatiPl01/react-native-sortables/issues/96)) ([a260acc](https://github.com/MatiPl01/react-native-sortables/commit/a260acc8340f6294ac57b07849acc91b576e0268))
- Add grid items spacing via `rowGap` and `columnGap` ([#82](https://github.com/MatiPl01/react-native-sortables/issues/82)) ([120e66b](https://github.com/MatiPl01/react-native-sortables/commit/120e66bb1a2da153fef98c969dff946e217b9779))
- Add item context, add working touchable ([#121](https://github.com/MatiPl01/react-native-sortables/issues/121)) ([cf35be0](https://github.com/MatiPl01/react-native-sortables/commit/cf35be095247989f967fcbe609cf1e8b3a86d260))
- Add optional haptic feedback via react-native-haptic-feedback ([#69](https://github.com/MatiPl01/react-native-sortables/issues/69)) ([072283d](https://github.com/MatiPl01/react-native-sortables/commit/072283d1259172712142c85194cec15a09ec1778))
- Allow animated props to be passed to components ([#42](https://github.com/MatiPl01/react-native-sortables/issues/42)) ([a8b6e7e](https://github.com/MatiPl01/react-native-sortables/commit/a8b6e7eeb4bfa0e96459b0ee6ca5e377d7db6ad6))
- Animated container height ([#162](https://github.com/MatiPl01/react-native-sortables/issues/162)) ([42eff3c](https://github.com/MatiPl01/react-native-sortables/commit/42eff3c49a0042724e0e3ffabe852d2d52e50656))
- Animated container height changes and column dimensions change ([#83](https://github.com/MatiPl01/react-native-sortables/issues/83)) ([88190c4](https://github.com/MatiPl01/react-native-sortables/commit/88190c43eff873322ee48e159fcdf97d148dad61))
- Auto scroll provider ([#45](https://github.com/MatiPl01/react-native-sortables/issues/45)) ([c6ff65d](https://github.com/MatiPl01/react-native-sortables/commit/c6ff65d851801e048654c3482796089aab32ce0f))
- Basic SortableView and MeasurementsProvider implementation ([#2](https://github.com/MatiPl01/react-native-sortables/issues/2)) ([af06231](https://github.com/MatiPl01/react-native-sortables/commit/af06231e6fb788e29c5c58f84af092ae146e855c))
- Clean up draggable view implementation, add decoration component ([#60](https://github.com/MatiPl01/react-native-sortables/issues/60)) ([edc04f8](https://github.com/MatiPl01/react-native-sortables/commit/edc04f8e669bf9a2ccf1f662e27d0eeb09f8fe5a))
- Data change examples ([#115](https://github.com/MatiPl01/react-native-sortables/issues/115)) ([b55622d](https://github.com/MatiPl01/react-native-sortables/commit/b55622d7f3308c3e9b6ef8d1468b0d673860d0f0))
- Debug helper components for layout debugging ([#127](https://github.com/MatiPl01/react-native-sortables/issues/127)) ([f829fa4](https://github.com/MatiPl01/react-native-sortables/commit/f829fa49206dfbadec9ef1315fef0830d3bac63b))
- Debug provider ([#132](https://github.com/MatiPl01/react-native-sortables/issues/132)) ([9f91a6a](https://github.com/MatiPl01/react-native-sortables/commit/9f91a6a08c8cf75a4ed57b4fb9f3727317d3115f))
- FlatList auto scroll example ([#46](https://github.com/MatiPl01/react-native-sortables/issues/46)) ([20e6b4b](https://github.com/MatiPl01/react-native-sortables/commit/20e6b4bbaf21b7b5ad6b8bd4131db62b968c1c5f))
- Flex items reordering ([#15](https://github.com/MatiPl01/react-native-sortables/issues/15)) ([7421d03](https://github.com/MatiPl01/react-native-sortables/commit/7421d0338629c4bb21bf69f9b67f33d495a4e455))
- Flex layout provider ([#6](https://github.com/MatiPl01/react-native-sortables/issues/6)) ([16be3f8](https://github.com/MatiPl01/react-native-sortables/commit/16be3f82ee696fcd0a88edcb3bf55b4754503410))
- Flex order updater reimplementation ([#165](https://github.com/MatiPl01/react-native-sortables/issues/165)) ([02ee7e0](https://github.com/MatiPl01/react-native-sortables/commit/02ee7e013e37a55e6b3074546b9e5a12138c830f))
- Grid items reordering ([#14](https://github.com/MatiPl01/react-native-sortables/issues/14)) ([f8b8ea8](https://github.com/MatiPl01/react-native-sortables/commit/f8b8ea869660dc3fabe7cd3ce6669efb26f7bfc9))
- Grid layout provider ([#5](https://github.com/MatiPl01/react-native-sortables/issues/5)) ([8890c7c](https://github.com/MatiPl01/react-native-sortables/commit/8890c7cc4bb94578392188cbc6881cef7ffceb0f))
- Implement debug examples ([#135](https://github.com/MatiPl01/react-native-sortables/issues/135)) ([c8354fb](https://github.com/MatiPl01/react-native-sortables/commit/c8354fb22dfc97142a7bcb4f49d98495e783ab53))
- Item layout animations ([#151](https://github.com/MatiPl01/react-native-sortables/issues/151)) ([347abfe](https://github.com/MatiPl01/react-native-sortables/commit/347abfe4ddbd1f6b18c9dc478f5bba4451606e0a))
- Migrate example to the new architecture, add flash-list example ([#55](https://github.com/MatiPl01/react-native-sortables/issues/55)) ([92238e3](https://github.com/MatiPl01/react-native-sortables/commit/92238e3aee5a049b2fdc87c99b3ef96920fef717))
- Navigation state persistence and example styles enhancements ([#107](https://github.com/MatiPl01/react-native-sortables/issues/107)) ([c2984b0](https://github.com/MatiPl01/react-native-sortables/commit/c2984b0a0f41eb63cc574ec3fe6e6740a468da2d))
- Refine grid swap ordering strategy ([#167](https://github.com/MatiPl01/react-native-sortables/issues/167)) ([7552470](https://github.com/MatiPl01/react-native-sortables/commit/75524707cccd2f98b8f6085793628e44550f850e))
- Sortable flex auto scroll examples ([#100](https://github.com/MatiPl01/react-native-sortables/issues/100)) ([118b359](https://github.com/MatiPl01/react-native-sortables/commit/118b35924a5b4f17d84e29b677b338d0f0d2f347))
- Sortable grid base component that displays items in a grid ([#4](https://github.com/MatiPl01/react-native-sortables/issues/4)) ([b058cc7](https://github.com/MatiPl01/react-native-sortables/commit/b058cc768ebd0eb2f7598b309256abed744ee132))
- SortableGrid auto scroll examples ([#106](https://github.com/MatiPl01/react-native-sortables/issues/106)) ([26707a5](https://github.com/MatiPl01/react-native-sortables/commit/26707a5dea5c1a415dfba8fa83606bbd348b02cb))
- Start working on customizable sort strategy ([#166](https://github.com/MatiPl01/react-native-sortables/issues/166)) ([726a87c](https://github.com/MatiPl01/react-native-sortables/commit/726a87c708ce3519f059159305f8de04a474f0b1))
- Support item count change in state in reaction to order change ([#116](https://github.com/MatiPl01/react-native-sortables/issues/116)) ([3aeffd7](https://github.com/MatiPl01/react-native-sortables/commit/3aeffd75fcf50e8505926da4cbf40f4654568ca5))
- Use layout animations for sortable items position updates ([#172](https://github.com/MatiPl01/react-native-sortables/issues/172)) ([fce8e15](https://github.com/MatiPl01/react-native-sortables/commit/fce8e15e446b2e6627c1bb36da91b8a01edac773))
