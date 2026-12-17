---
title: "Mathematical Foundations of Reinforcement Learning"
authors:
  - "Shiyu Zhao"
shortAuthors: "Zhao"
venue: "Springer Nature Press & Tsinghua University Press"
year: 2025
license: "Free PDF and slides from the author · not mirrored here"
licenseUrl: "https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning"
topic: "Reinforcement Learning"
dateAdded: 2026-12-17
readerPath: "/notes/math-foundations-rl/"
readerLabel: "Open Study Notes"
abstract: "A mathematical but friendly introduction to the basic concepts, problems and classic algorithms of reinforcement learning. Ten chapters build from Markov decision processes and the Bellman equation through dynamic programming, Monte Carlo, stochastic approximation and temporal-difference learning, to value function approximation, policy gradient and actor-critic methods. Every example runs in the same grid world."
abstractLabel: "About the Book"
links:
  pdf: "https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Book-all-in-one.pdf"
  repo: "https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning"
  slides: "https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/tree/main/Lecture%20slides"
  videos: "https://www.youtube.com/playlist?list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8"
  publisher: "https://link.springer.com/book/9789819739431"
buildNote: "Nothing from the book is copied or mirrored. Every link goes to the author's own repository, lecture playlist or publisher page. The study notes are a condensed summary written for this site: definitions and update rules restated in the book's notation and checked against the chapter PDFs, plus self-check questions. They are a companion to the book, not a replacement for it."
bibtex: |
  @book{zhao2025RLBook,
    title={Mathematical Foundations of Reinforcement Learning},
    author={S. Zhao},
    year={2025},
    publisher={Springer Press}
  }
---

## Why it is kept here

Most reinforcement learning texts teach the procedure of an algorithm and leave the reason for it implicit. Zhao builds every algorithm out of two equations. The Bellman equation evaluates a policy. The Bellman optimality equation characterises the best one. Everything after Chapter 4 is a way of solving one of those two equations without a model, with samples, or with a function in place of a table.

The ten chapters split into tools (1 to 3, plus the stochastic approximation of Chapter 6) and algorithms (4, 5, 7 to 10). Each chapter depends on the one before it, so read them in order. All examples run in the same grid world, which makes it easy to compare one method with another.

## How to study it

1. Read a chapter PDF with the matching lecture video. The English playlist follows the chapters one to one.
2. Work the grid world example by hand once. Then run the author's Python grid world code.
3. Close the book and answer the check questions in the [study notes](/notes/math-foundations-rl/). Each chapter section there links back to its PDF, slides and lecture.

## Chapter map

| | Chapter | Role |
|---|---|---|
| 01 | Basic Concepts | Vocabulary: state, action, policy, reward, return, MDP |
| 02 | State Values and Bellman Equation | Policy evaluation |
| 03 | Optimal State Values and Bellman Optimality Equation | What optimal means, and why it exists |
| 04 | Value Iteration and Policy Iteration | Model-based solutions of the BOE |
| 05 | Monte Carlo Methods | The first model-free algorithms |
| 06 | Stochastic Approximation | Robbins-Monro, Dvoretzky, SGD |
| 07 | Temporal-Difference Methods | TD, Sarsa, n-step Sarsa, Q-learning |
| 08 | Value Function Methods | From tables to functions, DQN |
| 09 | Policy Gradient Methods | Optimising a parameterised policy |
| 10 | Actor-Critic Methods | QAC, A2C, off-policy and deterministic |
