# PokeCalc App Specifications

## Purpose

PokeCalc provides a damage calculator for PokeMMO with Android floating overlay, iOS standalone, and web versions. Accurate to PokeMMO-specific mechanics (Gen 5 formula, 17 types, star moves, custom items/abilities).

---

## 1. damage-engine

### Requirement: Gen5DamageFormula

The system SHALL implement the Gen 5 damage formula as used in PokeMMO, including all modifiers (STAB, type effectiveness, critical hit, random, item, ability, weather, terrain, burn, paralysis, etc.).

#### Scenario: Basic Damage Calculation

- GIVEN a Pokemon with 100 Attack using a 100 base power physical move
- WHEN damage is calculated against a Pokemon with 100 Defense
- THEN result SHALL be within 1% of PokeMMO in-game damage roll (no modifiers)

#### Scenario: STAB Modifier

- GIVEN a Pokemon using a move of its own type
- WHEN damage is calculated
- THEN a 1.5x STAB multiplier SHALL be applied

#### Scenario: Star Move Base Power

- GIVEN a Pokemon using a star move with custom base power (e.g., Meteor Mash star)
- WHEN damage is calculated
- THEN the move SHALL use the star move's base power, not the normal move's

---

## 2. pokemon-data

### Requirement: PokeMMODataLayer

The system SHALL provide a data layer for Pokemon, moves, items, abilities specific to PokeMMO (17 types, no Fairy, star moves, custom items).

#### Scenario: Type Chart Accuracy

- GIVEN the type chart data
- WHEN querying type effectiveness between two types
- THEN result SHALL match PokeMMO's 17-type chart (no Fairy)

#### Scenario: Star Move Availability

- GIVEN a Pokemon species
- WHEN querying its available moves
- THEN star moves SHALL be included with custom base power and effects

---

## 3. calculator-ui

### Requirement: StatInputUI

The system SHALL provide UI for entering Pokemon stats (EVs, IVs, nature, level, item, ability) and selecting Pokemon and moves via search.

#### Scenario: Pokemon Search

- GIVEN user types a partial Pokemon name
- WHEN search is triggered
- THEN results SHALL appear in <200ms and include all matching PokeMMO species

#### Scenario: Damage Display

- GIVEN stats and moves are entered
- WHEN calculation completes
- THEN display SHALL show min/max damage, KO chance percentages (0-100%), and damage rolls

---

## 4. floating-overlay

### Requirement: AndroidOverlay

The system SHALL provide a floating overlay on Android using SYSTEM_ALERT_WINDOW via expo-draw-over-apps, with bubble → expand → minimize lifecycle.

#### Scenario: Overlay Launch

- GIVEN app is installed with overlay permission
- WHEN overlay is activated
- THEN a floating bubble SHALL appear over other apps (including PokeMMO)

#### Scenario: Expand to Calculator

- GIVEN overlay bubble is visible
- WHEN user taps bubble
- THEN overlay SHALL expand to show full calculator UI

#### Scenario: Minimize to Bubble

- GIVEN overlay is expanded
- WHEN user taps minimize button
- THEN overlay SHALL collapse back to bubble

---

## 5. set-storage

### Requirement: LocalSetPersistence

The system SHALL save and load Pokemon sets and calculation history locally via expo-sqlite.

#### Scenario: Save Set

- GIVEN user configures a Pokemon set
- WHEN save is triggered
- THEN set SHALL be persisted to local SQLite database

#### Scenario: Load Set

- GIVEN previously saved sets exist
- WHEN user navigates to sets screen
- THEN list of saved sets SHALL be displayed

---

## 6. import-export

### Requirement: SmogonPasteFormat

The system SHALL import and export Pokemon sets in Smogon paste format.

#### Scenario: Import Smogon Paste

- GIVEN user provides a Smogon paste text
- WHEN import is triggered
- THEN system SHALL parse and populate calculator with the set

#### Scenario: Export to Smogon Paste

- GIVEN user has a configured Pokemon set
- WHEN export is triggered
- THEN system SHALL generate valid Smogon paste text

---

## 7. monetization

### Requirement: AdMobIntegration

The system SHALL integrate AdMob for banner ads at bottom of calculator screen and interstitial ads on set save.

#### Scenario: Banner Display

- GIVEN app is on calculator screen
- WHEN screen loads
- THEN banner ad SHALL appear at bottom without breaking layout

#### Scenario: Interstitial on Save

- GIVEN user saves a set
- WHEN save completes
- THEN interstitial ad SHALL be shown (with frequency cap)