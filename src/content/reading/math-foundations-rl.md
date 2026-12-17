---
title: "Mathematical Foundations of Reinforcement Learning"
authors:
  - "Shiyu Zhao"
shortAuthors: "Zhao"
venue: "Springer Nature Press & Tsinghua University Press"
year: 2025
license: "© Shiyu Zhao and the publishers"
licenseUrl: "https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning"
topic: "Reinforcement Learning"
dateAdded: 2026-12-17
readerPath: "/reading/books/math-foundations-rl/"
abstract: "A mathematical but friendly introduction to the basic concepts, problems and classic algorithms of reinforcement learning. Ten chapters build from Markov decision processes and the Bellman equation through dynamic programming, Monte Carlo, stochastic approximation and temporal-difference learning, to value function approximation, policy gradient and actor-critic methods. Every example runs in the same grid world."
abstractLabel: "About the Book"
links:
  pdf: "https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Book-all-in-one.pdf"
  repo: "https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning"
  slides: "https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/tree/main/Lecture%20slides"
  videos: "https://www.youtube.com/playlist?list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8"
  publisher: "https://link.springer.com/book/9789819739431"
buildNote: "Converted for personal study from Shiyu Zhao’s individual PDFs with MinerU and the original page layout. The HTML reader preserves the figures and lets you copy equations as LaTeX. Hover over a block or tap it to add a note. Notes stay in this browser. Use Export to back them up or move them to another device. Check the linked source PDFs for exact notation."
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

1. Read each chapter alongside the matching lecture video. The English playlist follows the chapters one to one.
2. Work the grid world example by hand once. Then run the author's Python grid world code.

## Chapter map

[Contents](/reading/books/math-foundations-rl/) · [Preface](/reading/books/math-foundations-rl/preface/) · [Overview](/reading/books/math-foundations-rl/overview/)

| | Chapter | Role |
|---|---|---|
| 01 | [Basic Concepts](/reading/books/math-foundations-rl/ch-01/) | Vocabulary: state, action, policy, reward, return, MDP |
| 02 | [State Values and Bellman Equation](/reading/books/math-foundations-rl/ch-02/) | Policy evaluation |
| 03 | [Optimal State Values and Bellman Optimality Equation](/reading/books/math-foundations-rl/ch-03/) | What optimal means, and why it exists |
| 04 | [Value Iteration and Policy Iteration](/reading/books/math-foundations-rl/ch-04/) | Model-based solutions of the BOE |
| 05 | [Monte Carlo Methods](/reading/books/math-foundations-rl/ch-05/) | The first model-free algorithms |
| 06 | [Stochastic Approximation](/reading/books/math-foundations-rl/ch-06/) | Robbins-Monro, Dvoretzky, SGD |
| 07 | [Temporal-Difference Methods](/reading/books/math-foundations-rl/ch-07/) | TD, Sarsa, n-step Sarsa, Q-learning |
| 08 | [Value Function Methods](/reading/books/math-foundations-rl/ch-08/) | From tables to functions, DQN |
| 09 | [Policy Gradient Methods](/reading/books/math-foundations-rl/ch-09/) | Optimising a parameterised policy |
| 10 | [Actor-Critic Methods](/reading/books/math-foundations-rl/ch-10/) | QAC, A2C, off-policy and deterministic |

[Appendices](/reading/books/math-foundations-rl/appendix/) · [Bibliography](/reading/books/math-foundations-rl/appendix/#bibliography) · [Symbols](/reading/books/math-foundations-rl/appendix/#symbols) · [Index](/reading/books/math-foundations-rl/appendix/#index) · [Errata](/reading/books/math-foundations-rl/errata/)
