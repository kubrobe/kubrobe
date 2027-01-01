---
number: 105
title: Korean street
summary: A Korean study game drawn as a bright hillside street. Each shop is a task for the day, and it lights up when you finish it.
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
  - Web Audio
  - onnxruntime-web
  - Zipformer speech recognition (k2-fsa)
  - Qwen3-TTS and VoxCPM2 (voices)
links:
  - label: Open the street
    href: /korean-street/
gallery:
  - src: ../../assets/work/korean-street/street.png
    alt: "Korean street by day: small shops on a green hillside under a blue sky, with a panel for the next task."
    caption: The street by day
  - src: ../../assets/work/korean-street/night.png
    alt: "Korean street at night: the same hillside with lit windows and a moonlit sky."
    caption: The street at night
  - src: ../../assets/work/korean-street/speak.png
    alt: "Korean street speaking step after a recording: every syllable came through."
    caption: Speaking
presentation: devices
gallerySource: Screenshots of the visitor version at phone size.
facts:
  - value: "7"
    label: Shops
    note: Six are open to visitors
  - value: "5"
    label: Stops in Suwon
    note: From the airport desk to the campus
  - value: "12"
    label: Games and extras
    note: Studying earns coins for a room you furnish
  - value: "694"
    label: Recorded lines
    note: All in synthetic voices
---

## What it is

A website for studying Korean, built like a small game. The home screen is a hillside street that follows the real time in Suwon, so it's day when it's day there and night when it's night. Your character walks to the shop you tap, and finishing the task inside turns the lights on.

## The shops

- **책방, the bookshop.** Review cards that return after one day, then two, four and more.
- **노래방, the singing room.** A pronunciation drill: tell two close words apart, then say them yourself.
- **카페, the café.** A short drama scene to hear before you see any text.
- **편의점, the store.** Five new phrases for daily life in Korea.
- **수선집, the mending shop.** Sentences you said wrong come back until you say them right on two different days.
- **포장마차, the tent bar.** Role-play with an AI owner. The owner only talks in my own version, so here you can look inside and listen.
- **옥탑방, the rooftop.** One sentence about your day, your score, and the plan for tomorrow.

## The bus to Suwon

Five stops with real situations to talk through: the immigration desk, the airport bus, the dorm office, the residence card and the campus. You hear a question, you have a goal, and you find your own words.

## The games

- **A story in six evenings.** Someone turns on the rooftop light every night. You get one part a day.
- **Dubbing.** You act one role in a short scene and watch it back with your voice in it.
- **The Friday tiger.** He asks, you answer out loud before the bar runs out.
- **Noisy listening.** Lines on the subway, at the market and on the phone, louder each time you get one right.
- **Quick rounds.** A store counter with a queue behind you, a sound battle with a magpie, and one sentence said three ways for a friend, a clerk and a professor.

## How it checks your voice

A Korean speech recognition model runs in the browser and compares what it heard with the line, syllable by syllable. It also draws your pitch over the teacher's. Your voice is not sent anywhere. The model is about 80 MB, so it downloads only if you choose to use the microphone. Without one, you say the line, listen, and check yourself.

## Good to know

Texting a friend, the phone call and the photo shop use an AI in my own version. Here they show lines written in advance. The buttons and explanations are in English for now. Your progress stays on your device.
