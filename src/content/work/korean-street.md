---
number: 105
title: Korean street
summary: A Korean study app drawn as a night alley. Seven shops hold the day's seven tasks, and each one lights up when you finish it.
type: app
year: 2026
status: in-progress
featured: true
order: 3
role: Personal project, built with AI coding help
timeline: Started 30 Dec 2026
stack:
  - JavaScript
  - SVG
  - onnxruntime-web
  - Zipformer speech recognition (k2-fsa)
  - Qwen3-TTS (voices)
links:
  - label: Open the street
    href: /korean-street/
gallery:
  - src: ../../assets/work/korean-street/street.png
    alt: "Korean street home screen: a night alley with four shops lit and a panel for the next task."
    caption: The street
  - src: ../../assets/work/korean-street/speak.png
    alt: "Korean street speaking step after a recording: every syllable came through."
    caption: Speaking
  - src: ../../assets/work/korean-street/card.png
    alt: Korean street review card turned over, asking whether you knew it.
    caption: Review card
presentation: devices
gallerySource: Screenshots of the visitor version at phone size.
facts:
  - value: "7"
    label: Shops
    note: Six are open to visitors
  - value: "171"
    label: Review cards
    note: Each comes back just before you forget it
  - value: "14"
    label: Drama scenes
    note: Three questions each, then you read them aloud
  - value: "415"
    label: Recorded lines
    note: Four synthetic voices
---

## What it is

A website for studying Korean, about three hours a day if you do all of it. The home screen is a hillside alley at night. Every shop is one task, and finishing it turns the lights on.

## The shops

- **책방, the bookshop.** Review cards that return after one day, then two, four and more.
- **노래방, the singing room.** A pronunciation drill: tell two close words apart, then say them yourself.
- **창가 카페, the window café.** A short drama scene to hear before you see any text.
- **편의점, the store.** Five new phrases for daily life in Korea.
- **수선집, the mending shop.** Sentences you said wrong come back until you say them right on two different days.
- **포장마차, the tent bar.** Role-play with an AI owner. The owner only talks in my own version, so here you can look inside and listen.
- **옥탑방, the rooftop.** One sentence about your day, your score, and the plan for tomorrow.

## How it checks your voice

A Korean speech recognition model runs in the browser and compares what it heard with the line, syllable by syllable. Your voice is not sent anywhere. The model is about 80 MB, so it downloads only if you choose to use the microphone.

## Good to know

The buttons and explanations are in English for now. Your progress stays on your device.
