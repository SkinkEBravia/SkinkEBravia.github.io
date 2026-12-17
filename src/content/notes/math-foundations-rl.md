---
title: "Mathematical Foundations of RL"
description: "Chapter-by-chapter study notes on Shiyu Zhao's book: notation, the equations to memorise, and questions to answer with the book closed."
date: 2026-12-17
topic: "Reinforcement Learning"
---

Companion notes to *Mathematical Foundations of Reinforcement Learning* by Shiyu Zhao (Springer Nature Press & Tsinghua University Press, 2025). The book, slides and lectures are free from the [author's repository][repo]. These notes summarise them and do not replace them. The [reading entry](/reading/math-foundations-rl/) has the citation.

Each chapter has the same four parts: links to the chapter PDF, slides and lecture; the core ideas; the equations to know by heart; and check questions. Answer the questions before opening the answers.

**Notation.** Capitals are random variables ($S_t, A_t, R_{t+1}$), lowercase letters are samples ($s_t, a_t, r_{t+1}$). Bold-free vectors such as $v_\pi \in \mathbb{R}^{|\mathcal S|}$ stack a value for every state. $\doteq$ means equal by definition. Taking action $a_t$ in state $s_t$ yields reward $r_{t+1}$ and next state $s_{t+1}$.

| | Chapter | One line to remember |
|---|---|---|
| [01](#01--basic-concepts) | Basic Concepts | An MDP is states, actions, rewards, a model and the Markov property |
| [02](#02--state-values-and-bellman-equation) | Bellman Equation | $v_\pi = r_\pi + \gamma P_\pi v_\pi$ |
| [03](#03--bellman-optimality-equation) | Bellman Optimality Equation | $v = \max_\pi (r_\pi + \gamma P_\pi v)$ is a contraction |
| [04](#04--value-iteration-and-policy-iteration) | Value and Policy Iteration | Alternate a value step and a policy step |
| [05](#05--monte-carlo-methods) | Monte Carlo Methods | Replace the model with averaged returns |
| [06](#06--stochastic-approximation) | Stochastic Approximation | Find a root from noisy samples |
| [07](#07--temporal-difference-methods) | Temporal-Difference Methods | Solve a Bellman equation with RM |
| [08](#08--value-function-methods) | Value Function Methods | Values become a function of weights |
| [09](#09--policy-gradient-methods) | Policy Gradient Methods | Ascend $\mathbb E[\nabla_\theta \ln \pi \, q_\pi]$ |
| [10](#10--actor-critic-methods) | Actor-Critic Methods | Policy gradient with a learned critic |

## 01 · Basic Concepts

**Read** [Chapter 1 PDF][c1] · [Slides L1][s1] · [Lecture L1][l1]

**Core ideas**

- The running example is a grid world. A robot moves between cells, avoids forbidden cells and tries to reach a target cell. Every later algorithm is tested on it.
- **State** $s \in \mathcal S$ and **action** $a \in \mathcal A(s)$. The **state transition** is a conditional distribution $p(s' \mid s, a)$.
- A **policy** $\pi(a \mid s)$ is a distribution over actions for each state. It can be deterministic or stochastic.
- The **reward** is $r$, drawn from $p(r \mid s, a)$. In the grid world: $r_{\text{boundary}} = -1$, $r_{\text{forbidden}} = -1$, $r_{\text{target}} = +1$, otherwise $0$. The book writes reward as depending on the state and the action.
- A **trajectory** is a state-action-reward chain. Its **discounted return** with discount rate $\gamma \in (0, 1)$ is the quantity to maximise.
- An **episode** is a trajectory that stops at a terminal state. Continuing tasks never stop. The book converts episodic tasks into continuing ones: either the target becomes an absorbing state, or it stays a normal state that the agent learns never to leave.
- A **Markov decision process** has sets ($\mathcal S$, $\mathcal A(s)$, $\mathcal R(s,a)$), a model ($p(s' \mid s,a)$, $p(r \mid s,a)$), a policy, and the Markov property. Fixing the policy turns an MDP into a Markov process.

**Know by heart**

$$
G = r_1 + \gamma r_2 + \gamma^2 r_3 + \cdots = \sum_{k=0}^{\infty} \gamma^k r_{k+1}
$$

$$
p(s_{t+1} \mid s_t, a_t, s_{t-1}, a_{t-1}, \dots, s_0, a_0) = p(s_{t+1} \mid s_t, a_t)
$$

**Check yourself**

1. Why is a discount rate needed for a continuing task?
2. What does a $\gamma$ close to $0$ do to the agent's behaviour, compared with a $\gamma$ close to $1$?
3. Is a reward a function of $(s, a)$ or of $(s, a, s')$ in this book?

<details>
<summary>Answers</summary>

1. The undiscounted sum of an infinite trajectory can diverge. With $\gamma < 1$ and bounded rewards the return is finite.
2. A small $\gamma$ makes the agent short-sighted: near-term rewards dominate. A large $\gamma$ makes it far-sighted.
3. It is written as $p(r \mid s, a)$. The reward may really depend on $s'$ too, but $s'$ itself depends on $(s,a)$, so $p(r \mid s,a) = \sum_{s'} p(r \mid s,a,s')\, p(s' \mid s,a)$ loses nothing.

</details>

## 02 · State Values and Bellman Equation

**Read** [Chapter 2 PDF][c2] · [Slides L2][s2] · [Lecture L2][l2]

**Core ideas**

- Returns evaluate a policy. The **state value** is the expected return starting from a state.
- **Bootstrapping**: the value of one state depends on the values of other states, possibly including itself. The Bellman equation writes this down for all states at once.
- The Bellman equation is a set of linear equations. Solving it for a given policy is **policy evaluation**.
- The **action value** $q_\pi(s,a)$ is the expected return after taking $a$ in $s$ and following $\pi$ afterwards. It is what you need to improve a policy.

**Know by heart**

$$
G_t = R_{t+1} + \gamma R_{t+2} + \gamma^2 R_{t+3} + \cdots, \qquad v_\pi(s) \doteq \mathbb E[G_t \mid S_t = s]
$$

The Bellman equation, elementwise:

$$
v_\pi(s) = \sum_{a} \pi(a \mid s) \Big[ \sum_{r} p(r \mid s, a)\, r + \gamma \sum_{s'} p(s' \mid s, a)\, v_\pi(s') \Big], \quad s \in \mathcal S
$$

With $r_\pi(s) = \sum_a \pi(a \mid s) \sum_r p(r \mid s,a)\, r$ and $[P_\pi]_{ss'} = \sum_a \pi(a \mid s)\, p(s' \mid s,a)$, the matrix-vector form and its two solutions are

$$
v_\pi = r_\pi + \gamma P_\pi v_\pi, \qquad v_\pi = (I - \gamma P_\pi)^{-1} r_\pi, \qquad v_{k+1} = r_\pi + \gamma P_\pi v_k \to v_\pi
$$

State and action values are two views of the same thing:

$$
v_\pi(s) = \sum_a \pi(a \mid s)\, q_\pi(s,a), \qquad q_\pi(s,a) = \sum_r p(r \mid s,a)\, r + \gamma \sum_{s'} p(s' \mid s,a)\, v_\pi(s')
$$

**Check yourself**

1. Why is $I - \gamma P_\pi$ always invertible?
2. Why does the book prefer the iterative solution to the closed form?
3. Does $q_\pi(s,a)$ make sense for an action that $\pi$ never takes at $s$?

<details>
<summary>Answers</summary>

1. $P_\pi$ is row-stochastic, so its spectral radius is $1$. Every eigenvalue of $\gamma P_\pi$ has modulus at most $\gamma < 1$, so $1$ is not an eigenvalue of $\gamma P_\pi$. Moreover $(I - \gamma P_\pi)^{-1} = \sum_k \gamma^k P_\pi^k \ge I$ elementwise.
2. Inverting a matrix of size $|\mathcal S|$ is expensive. The iteration converges for any start because $\gamma P_\pi$ is a contraction.
3. Yes. It is the value of trying that action once and then following $\pi$. This is exactly what policy improvement needs.

</details>

## 03 · Bellman Optimality Equation

**Read** [Chapter 3 PDF][c3] · [Slides L3][s3] · [Lecture L3][l3]

**Core ideas**

- A policy $\pi^*$ is **optimal** if $v_{\pi^*}(s) \ge v_\pi(s)$ for every state and every policy. The book proves it exists.
- The **Bellman optimality equation** (BOE) has a maximisation over policies inside it, so it is nonlinear. The maximum is reached by a greedy deterministic policy.
- The right-hand side is a **contraction mapping** in the max norm. The contraction mapping theorem then gives existence, uniqueness and an algorithm in one stroke.
- The solution $v^*$ is the optimal state value, and the greedy policy with respect to it is optimal. $v^*$ is unique. The optimal policy may not be.
- What shapes the optimal policy: the rewards and $\gamma$. An affine change $r \to \alpha r + \beta$ with $\alpha > 0$ leaves optimal policies unchanged. Detours are avoided even without step penalties, because discounting already makes delay costly.

**Know by heart**

$$
v(s) = \max_{\pi(s)} \sum_a \pi(a \mid s) \Big[ \sum_r p(r \mid s,a)\, r + \gamma \sum_{s'} p(s' \mid s,a)\, v(s') \Big] = \max_{\pi(s)} \sum_a \pi(a \mid s)\, q(s,a)
$$

$$
v = f(v) \doteq \max_\pi (r_\pi + \gamma P_\pi v), \qquad \| f(v_1) - f(v_2) \|_\infty \le \gamma \| v_1 - v_2 \|_\infty
$$

Contraction mapping theorem: if $\|f(x_1) - f(x_2)\| \le \gamma \|x_1 - x_2\|$ with $\gamma \in (0,1)$, then $x = f(x)$ has a unique fixed point $x^*$, and $x_{k+1} = f(x_k)$ converges to it exponentially fast from any $x_0$.

The greedy optimal policy:

$$
\pi^*(a \mid s) = \begin{cases} 1, & a = a^*(s) = \arg\max_a q^*(s,a) \\ 0, & \text{otherwise} \end{cases}
$$

If rewards change to $\alpha r + \beta$, the optimal value becomes $v' = \alpha v^* + \frac{\beta}{1-\gamma} \mathbf 1$.

**Check yourself**

1. Why is the maximum over $\pi(s)$ reached by a deterministic policy?
2. What do existence, uniqueness and the algorithm each come from?
3. Adding $+1$ to every reward: does the optimal policy change? Why?

<details>
<summary>Answers</summary>

1. $\sum_a \pi(a \mid s)\, q(s,a)$ is a weighted average of the $q(s,a)$, which is largest when all weight sits on the largest one.
2. All three come from the contraction mapping theorem applied to $f$.
3. No. Every policy's value shifts by the same $\frac{1}{1-\gamma}\mathbf 1$, so the ordering of policies is the same.

</details>

## 04 · Value Iteration and Policy Iteration

**Read** [Chapter 4 PDF][c4] · [Slides L4][s4] · [Lecture L4][l4]

**Core ideas**

- All three algorithms need the model, and every iteration has a value step and a policy step. This pattern is **generalised policy iteration**.
- **Value iteration** is the iteration suggested by the contraction mapping theorem. Its intermediate $v_k$ is not the value of any policy.
- **Policy iteration** evaluates the current policy exactly, then acts greedily. Each new policy is at least as good as the last.
- **Truncated policy iteration** stops policy evaluation after $j$ steps. $j = 1$ is value iteration and $j = \infty$ is policy iteration.

**Know by heart**

Value iteration:

$$
\pi_{k+1} = \arg\max_\pi (r_\pi + \gamma P_\pi v_k), \qquad v_{k+1} = r_{\pi_{k+1}} + \gamma P_{\pi_{k+1}} v_k
$$

Policy iteration:

$$
v_{\pi_k} = r_{\pi_k} + \gamma P_{\pi_k} v_{\pi_k}, \qquad \pi_{k+1} = \arg\max_\pi (r_\pi + \gamma P_\pi v_{\pi_k}), \qquad v_{\pi_{k+1}} \ge v_{\pi_k}
$$

Elementwise, both policy steps pick $a_k^*(s) = \arg\max_a q_k(s,a)$ with $q_k(s,a) = \sum_r p(r \mid s,a)\, r + \gamma \sum_{s'} p(s' \mid s,a)\, v_k(s')$.

**Check yourself**

1. Policy iteration needs a policy evaluation, which is itself an infinite iteration. How is that acceptable?
2. Starting from the same $v_0 = v_{\pi_0}$, how do the values of the three algorithms compare after one iteration?
3. Why does policy iteration often need fewer iterations than value iteration?

<details>
<summary>Answers</summary>

1. In practice the inner iteration is stopped when it is accurate enough, which is truncated policy iteration. Its convergence is still guaranteed.
2. Policy iteration $\ge$ truncated policy iteration $\ge$ value iteration, elementwise.
3. Each step uses a fully evaluated value, so each policy update is better informed. The price is more work per iteration.

</details>

## 05 · Monte Carlo Methods

**Read** [Chapter 5 PDF][c5] · [Slides L5][s5] · [Lecture L5][l5]

**Core ideas**

- No model, no values? Use data. Monte Carlo estimates an expectation with the average of samples, justified by the law of large numbers.
- **MC Basic** is policy iteration with the model-based evaluation step replaced by averaged episode returns for every $(s,a)$. It is correct but inefficient.
- **MC Exploring Starts** reuses each episode for every state-action pair it visits (first-visit or every-visit) and updates the policy episode by episode. It needs every $(s,a)$ to start some episode.
- **MC $\varepsilon$-Greedy** searches among $\varepsilon$-greedy policies instead of greedy ones. It explores by itself, so exploring starts are no longer needed.
- Larger $\varepsilon$ explores more and exploits less. With small $\varepsilon$, the best $\varepsilon$-greedy policy is consistent with the greedy optimal one.
- Episodes must be long enough for the return to reach the target. With too-short episodes, only states near the target get correct values.

**Know by heart**

$$
q_{\pi_k}(s,a) = \mathbb E[G_t \mid S_t = s, A_t = a] \approx \frac{1}{n} \sum_{i=1}^{n} g_{\pi_k}^{(i)}(s,a)
$$

Returns are computed backwards through an episode: $g \leftarrow \gamma g + r_{t+1}$.

The $\varepsilon$-greedy policy, with $\varepsilon \in [0,1]$:

$$
\pi(a \mid s) = \begin{cases} 1 - \dfrac{\varepsilon}{|\mathcal A(s)|}\big(|\mathcal A(s)| - 1\big), & \text{greedy action} \\[2mm] \dfrac{\varepsilon}{|\mathcal A(s)|}, & \text{each of the other } |\mathcal A(s)| - 1 \text{ actions} \end{cases}
$$

**Check yourself**

1. Why does MC estimate action values rather than state values?
2. What does exploring starts require, and why is it hard in practice?
3. Is the greedy action always more likely than any other action under $\varepsilon$-greedy?

<details>
<summary>Answers</summary>

1. Turning state values into a better policy needs the model, through $q(s,a)$. Estimating $q$ directly skips the model.
2. That every state-action pair starts at least one episode. In a real environment you often cannot place the agent anywhere you like.
3. Yes. $1 - \varepsilon\frac{|\mathcal A| - 1}{|\mathcal A|} \ge \frac{\varepsilon}{|\mathcal A|}$ for every $\varepsilon \in [0,1]$, with equality only at $\varepsilon = 1$.

</details>

## 06 · Stochastic Approximation

**Read** [Chapter 6 PDF][c6] · [Slides L6][s6] · [Lecture L6][l6]

**Core ideas**

- This chapter is a toolbox, not new RL. It explains why incremental, sample-by-sample updates converge, which Chapter 7 relies on.
- Mean estimation can be done incrementally. That is the first stochastic iterative algorithm in the book.
- **Robbins-Monro** (RM) finds a root of $g(w) = 0$ from noisy measurements, without knowing $g$ or its derivative.
- **Dvoretzky's theorem** is the general convergence tool. It proves RM and, later, TD and Q-learning.
- **SGD** is a special case of RM, applied to $g(w) = \nabla_w J(w)$. Far from the optimum it behaves like gradient descent. Near the optimum it gets noisier.
- Batch, mini-batch and stochastic gradient descent differ only in how many samples each step uses.

**Know by heart**

Incremental mean: $\;w_{k+1} = w_k - \frac{1}{k}(w_k - x_k)$, so that $w_{k+1} = \frac{1}{k} \sum_{i=1}^{k} x_i$.

Robbins-Monro, with noisy observation $\tilde g(w, \eta) = g(w) + \eta$:

$$
w_{k+1} = w_k - a_k\, \tilde g(w_k, \eta_k)
$$

It converges almost surely to the root $w^*$ if (a) $0 < c_1 \le \nabla_w g(w) \le c_2$; (b) $\sum_k a_k = \infty$ and $\sum_k a_k^2 < \infty$; (c) $\mathbb E[\eta_k \mid \mathcal H_k] = 0$ and $\mathbb E[\eta_k^2 \mid \mathcal H_k] < \infty$. The step size $a_k = 1/k$ satisfies (b).

Dvoretzky's theorem: the process $\Delta_{k+1} = (1 - \alpha_k)\Delta_k + \beta_k \eta_k$ converges to zero almost surely if $\sum_k \alpha_k = \infty$, $\sum_k \alpha_k^2 < \infty$ and $\sum_k \beta_k^2 < \infty$ uniformly almost surely, and $\mathbb E[\eta_k \mid \mathcal H_k] = 0$, $\mathbb E[\eta_k^2 \mid \mathcal H_k] \le C$ almost surely.

SGD for $\min_w J(w) = \mathbb E[f(w, X)]$:

$$
w_{k+1} = w_k - \alpha_k \nabla_w f(w_k, x_k)
$$

**Check yourself**

1. What does each half of $\sum a_k = \infty$, $\sum a_k^2 < \infty$ protect against?
2. Show that incremental mean estimation is an SGD algorithm.
3. Why is SGD fast at first and noisy near the end?

<details>
<summary>Answers</summary>

1. $\sum a_k^2 < \infty$ makes the steps shrink, so the noise dies out. $\sum a_k = \infty$ keeps them from shrinking too fast, so the iterate can travel any distance from a bad start.
2. Take $f(w, X) = \frac12 \|w - X\|^2$. Then $\nabla_w f = w - x_k$, and SGD with $\alpha_k = 1/k$ is the incremental mean.
3. The relative error between the stochastic and true gradient is bounded by a term inversely proportional to $|w_k - w^*|$. Far away, the true gradient dominates. Close to the optimum, the noise does.

</details>

## 07 · Temporal-Difference Methods

**Read** [Chapter 7 PDF][c7] · [Slides L7][s7] · [Lecture L7][l7]

**Core ideas**

- Every TD algorithm is an RM algorithm that solves a Bellman equation (or the BOE) from samples.
- TD learning of state values updates only the visited state, towards a **TD target**. The difference is the **TD error**.
- Unlike MC, TD is online and incremental, works on continuing tasks, and has lower variance. It bootstraps, so it is biased by its initial guess at first.
- **Sarsa** is the same idea for action values. With $\varepsilon$-greedy policy updates it learns optimal policies. **Expected Sarsa** averages the next action under $\pi$.
- **$n$-step Sarsa** interpolates: $n = 1$ is Sarsa and $n = \infty$ is MC.
- **Q-learning** solves the BOE in action-value form. Its target uses $\max_a$, so it is **off-policy**: the behaviour policy that produces data can differ from the target policy being learned.

**Know by heart**

TD for state values:

$$
v_{t+1}(s_t) = v_t(s_t) - \alpha_t(s_t) \Big[ v_t(s_t) - \big( r_{t+1} + \gamma v_t(s_{t+1}) \big) \Big]
$$

TD target $\bar v_t = r_{t+1} + \gamma v_t(s_{t+1})$, TD error $\delta_t = v_t(s_t) - \bar v_t$. It solves $v_\pi(s) = \mathbb E[R_{t+1} + \gamma v_\pi(S_{t+1}) \mid S_t = s]$.

All action-value TD methods share one form, $q_{t+1}(s_t,a_t) = q_t(s_t,a_t) - \alpha_t(s_t,a_t)\big[q_t(s_t,a_t) - \bar q_t\big]$, with target

| Algorithm | Target $\bar q_t$ |
|---|---|
| Sarsa | $r_{t+1} + \gamma q_t(s_{t+1}, a_{t+1})$ |
| Expected Sarsa | $r_{t+1} + \gamma \sum_a \pi_t(a \mid s_{t+1})\, q_t(s_{t+1}, a)$ |
| $n$-step Sarsa | $r_{t+1} + \gamma r_{t+2} + \cdots + \gamma^n q_t(s_{t+n}, a_{t+n})$ |
| Q-learning | $r_{t+1} + \gamma \max_a q_t(s_{t+1}, a)$ |
| Monte Carlo | $r_{t+1} + \gamma r_{t+2} + \gamma^2 r_{t+3} + \cdots$ |

Q-learning solves

$$
q(s,a) = \mathbb E\Big[ R_{t+1} + \gamma \max_{a'} q(S_{t+1}, a') \;\Big|\; S_t = s, A_t = a \Big]
$$

**Check yourself**

1. Why is Sarsa on-policy and Q-learning off-policy?
2. What experience sample does Sarsa need, and what does Q-learning need?
3. Trade-off of $n$ in $n$-step Sarsa?

<details>
<summary>Answers</summary>

1. Sarsa evaluates $\pi$ through the Bellman equation of $\pi$, so $a_{t+1}$ must come from $\pi$. Q-learning solves the BOE, which involves no policy, so any behaviour policy that visits enough pairs will do.
2. Sarsa: $(s_t, a_t, r_{t+1}, s_{t+1}, a_{t+1})$. Q-learning: $(s_t, a_t, r_{t+1}, s_{t+1})$.
3. Small $n$: low variance, more bias from the initial guess. Large $n$: less bias, more variance, and the update waits $n$ steps.

</details>

## 08 · Value Function Methods

**Read** [Chapter 8 PDF][c8] · [Slides L8][s8] · [Lecture L8][l8]

**Core ideas**

- A table cannot cover large or continuous state spaces. Replace it with $\hat v(s, w)$, parameterised by $w$. This saves storage and generalises: updating $w$ for one state changes nearby states too.
- Function approximation is an optimisation problem. The simplest objective is the squared error to the true values, weighted by the **stationary distribution** $d_\pi$.
- In the gradient update, the unknown $v_\pi(s_t)$ is replaced by an MC return or a TD target.
- **TD-Linear** with features $\phi(s)$ does not minimise the true value error. It converges to the minimiser of the **projected Bellman error**.
- Sarsa and Q-learning carry over by updating $w$ instead of a table cell.
- **Deep Q-learning** (DQN) adds a target network and experience replay, sampled uniformly.

**Know by heart**

$$
J(w) = \mathbb E\big[ (v_\pi(S) - \hat v(S, w))^2 \big], \quad S \sim d_\pi, \qquad d_\pi^T P_\pi = d_\pi^T
$$

$$
w_{t+1} = w_t + \alpha_t \big[ r_{t+1} + \gamma \hat v(s_{t+1}, w_t) - \hat v(s_t, w_t) \big] \nabla_w \hat v(s_t, w_t)
$$

TD-Linear, with $\hat v(s,w) = \phi^T(s) w$:

$$
w_{t+1} = w_t + \alpha_t \big[ r_{t+1} + \gamma \phi^T(s_{t+1}) w_t - \phi^T(s_t) w_t \big] \phi(s_t) \;\to\; w^* = A^{-1} b
$$

$$
A = \Phi^T D (I - \gamma P_\pi) \Phi, \qquad b = \Phi^T D r_\pi, \qquad D = \operatorname{diag}(d_\pi)
$$

Q-learning with function approximation:

$$
w_{t+1} = w_t + \alpha_t \big[ r_{t+1} + \gamma \max_{a} \hat q(s_{t+1}, a, w_t) - \hat q(s_t, a_t, w_t) \big] \nabla_w \hat q(s_t, a_t, w_t)
$$

DQN loss, with target-network parameters $w_T$ held fixed between syncs:

$$
J = \mathbb E\Big[ \big( R + \gamma \max_{a} \hat q(S', a, w_T) - \hat q(S, A, w) \big)^2 \Big]
$$

**Check yourself**

1. Why weight the error by $d_\pi$ rather than uniformly?
2. Tabular TD is a special case of TD-Linear. With which features?
3. Why does DQN need a target network and a replay buffer?

<details>
<summary>Answers</summary>

1. States the agent visits often matter more, and $d_\pi$ is what samples from a long run of $\pi$ follow, so SGD on sampled states minimises exactly this objective.
2. One-hot features: $\phi(s) = e_s$. Then $\phi^T(s) w = w(s)$ and the update touches only that entry.
3. The target network makes the target fixed while the main network is trained, so the loss is an ordinary regression. Replay breaks the correlation between consecutive samples and lets the uniform distribution assumed for $(S,A)$ hold.

</details>

## 09 · Policy Gradient Methods

**Read** [Chapter 9 PDF][c9] · [Slides L9][s9] · [Lecture L9][l9]

**Core ideas**

- So far, methods were value-based. Now the policy is a function $\pi(a \mid s, \theta)$, and we optimise a scalar metric $J(\theta)$ by gradient ascent.
- Two metrics: the **average state value** $\bar v_\pi$ and the **average reward** $\bar r_\pi$. In the discounted case they are equivalent up to a factor.
- The **policy gradient theorem** gives one expression for the gradient in every case. Remembering it is enough. Its proof is long.
- A softmax over action preferences keeps $\pi > 0$, which makes $\ln \pi$ defined and keeps the policy exploratory.
- **REINFORCE** is policy gradient with $q_\pi$ replaced by an MC return.

**Know by heart**

$$
\bar v_\pi = \sum_s d(s)\, v_\pi(s) = \mathbb E_{S \sim d}[v_\pi(S)], \qquad \bar r_\pi = \sum_s d_\pi(s)\, r_\pi(s) = \lim_{n \to \infty} \frac{1}{n} \mathbb E\Big[ \sum_{k=1}^{n} R_{t+k} \Big]
$$

$$
\bar r_\pi = (1 - \gamma)\, \bar v_\pi \quad \text{(discounted case, } d = d_\pi)
$$

Policy gradient theorem:

$$
\nabla_\theta J(\theta) = \sum_s \eta(s) \sum_a \nabla_\theta \pi(a \mid s, \theta)\, q_\pi(s,a) = \mathbb E_{S \sim \eta,\, A \sim \pi(S, \theta)} \big[ \nabla_\theta \ln \pi(A \mid S, \theta)\, q_\pi(S,A) \big]
$$

The step in between is $\nabla_\theta \pi = \pi \nabla_\theta \ln \pi$. Softmax policy: $\pi(a \mid s, \theta) = \dfrac{e^{h(s,a,\theta)}}{\sum_{a'} e^{h(s,a',\theta)}}$.

REINFORCE:

$$
\theta_{t+1} = \theta_t + \alpha \nabla_\theta \ln \pi(a_t \mid s_t, \theta_t)\, q_t(s_t, a_t)
$$

**Check yourself**

1. Why rewrite the gradient with $\ln \pi$?
2. Rewrite REINFORCE as $\theta_{t+1} = \theta_t + \alpha \beta_t \nabla_\theta \pi(a_t \mid s_t, \theta_t)$. What does $\beta_t$ say?
3. Why is REINFORCE called a Monte Carlo method?

<details>
<summary>Answers</summary>

1. It turns a sum weighted by $\pi$ into an expectation under $\pi$, which can be approximated with sampled actions.
2. $\beta_t = q_t(s_t,a_t) / \pi(a_t \mid s_t, \theta_t)$. A large $q_t$ pushes the probability of $a_t$ up (exploitation). A small $\pi(a_t \mid s_t)$ also pushes it up (exploration).
3. Its $q_t(s_t, a_t)$ is the sampled return from $t$ to the end of the episode.

</details>

## 10 · Actor-Critic Methods

**Read** [Chapter 10 PDF][c10] · [Slides L10][s10] · [Lecture L10][l10]

**Core ideas**

- The **actor** updates the policy. The **critic** estimates values for it. Actor-critic is policy gradient with $q_\pi$ learned by TD instead of MC.
- **QAC** is the simplest version: the critic is Sarsa with function approximation.
- The gradient is unchanged by a **baseline** $b(s)$, but its variance is not. A good baseline is $v_\pi(s)$, which gives the **advantage**.
- **A2C** estimates the advantage with the TD error, so it needs only a state-value critic.
- **Importance sampling** reweights samples from a behaviour policy $\beta$ to estimate expectations under $\pi$. It gives an **off-policy** actor-critic.
- A **deterministic** policy $a = \mu(s, \theta)$ has its own gradient theorem, with no expectation over actions. The algorithm is naturally off-policy. DDPG builds on it.

**Know by heart**

$$
\nabla_\theta J(\theta) = \mathbb E_{S \sim \eta,\, A \sim \pi} \big[ \nabla_\theta \ln \pi(A \mid S, \theta) \big( q_\pi(S,A) - b(S) \big) \big]
$$

The optimal baseline, and the usual one:

$$
b^*(s) = \frac{\mathbb E_{A \sim \pi}\big[ \|\nabla_\theta \ln \pi\|^2 q_\pi(s,A) \big]}{\mathbb E_{A \sim \pi}\big[ \|\nabla_\theta \ln \pi\|^2 \big]}, \qquad b(s) = v_\pi(s)
$$

A2C, with TD error as advantage estimate $\delta_t = r_{t+1} + \gamma v(s_{t+1}, w_t) - v(s_t, w_t)$:

$$
\theta_{t+1} = \theta_t + \alpha_\theta\, \delta_t \nabla_\theta \ln \pi(a_t \mid s_t, \theta_t), \qquad w_{t+1} = w_t + \alpha_w\, \delta_t \nabla_w v(s_t, w_t)
$$

Importance sampling:

$$
\mathbb E_{X \sim p_0}[X] = \mathbb E_{X \sim p_1}\Big[ \frac{p_0(X)}{p_1(X)} X \Big]
$$

The off-policy policy gradient, with behaviour policy $\beta$:

$$
\nabla_\theta J(\theta) = \mathbb E_{S \sim \rho,\, A \sim \beta}\Big[ \frac{\pi(A \mid S, \theta)}{\beta(A \mid S)} \nabla_\theta \ln \pi(A \mid S, \theta)\, q_\pi(S,A) \Big]
$$

Deterministic policy gradient theorem:

$$
\nabla_\theta J(\theta) = \mathbb E_{S \sim \eta} \Big[ \nabla_\theta \mu(S) \big( \nabla_a q_\mu(S, a) \big) \big|_{a = \mu(S)} \Big]
$$

**Check yourself**

1. Why does a baseline not change the expected gradient?
2. Why can $\delta_t$ stand in for the advantage $q_\pi(s,a) - v_\pi(s)$?
3. Why is the deterministic actor-critic off-policy without importance weights?

<details>
<summary>Answers</summary>

1. $\sum_a \nabla_\theta \pi(a \mid s, \theta)\, b(s) = b(s) \nabla_\theta \sum_a \pi(a \mid s, \theta) = b(s) \nabla_\theta 1 = 0$.
2. $q_\pi(s,a) = \mathbb E[R_{t+1} + \gamma v_\pi(S_{t+1}) \mid s, a]$, so the TD error is a one-sample estimate of the advantage. It needs one network instead of two.
3. Its gradient has no expectation over actions. The action is computed by $\mu$, so the data can come from any behaviour policy.

</details>

## Appendix · Mathematical preliminaries

**Read** [Appendix PDF][app] · [Errata for the Springer version][errata] · [Grid world code][code]

- **A. Probability.** Random variables, conditional expectation, the law of total expectation, variance. Most derivations in Chapters 2 and 7 are one application of $\mathbb E[X] = \mathbb E\big[\mathbb E[X \mid Y]\big]$.
- **B. Measure-theoretic probability.** What *almost surely* means. Read it before the convergence proofs of Chapter 6.
- **C. Convergence of sequences.** Monotone and bounded sequences, then their stochastic versions (quasimartingales). Used in the proof of Dvoretzky's theorem.
- **D. Gradient descent.** Convexity, step sizes and convergence of deterministic gradient descent. The background for Chapters 6, 8 and 9.

[repo]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning
[c1]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%201%20Basic%20Concepts.pdf
[s1]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L1-Basic%20concepts.pdf
[l1]: https://www.youtube.com/watch?v=zJHtM5dN69g&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=2
[c2]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%202%20State%20Values%20and%20Bellman%20Equation.pdf
[s2]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L2-Bellman%20equation.pdf
[l2]: https://www.youtube.com/watch?v=XCzWrlgZCwc&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=4
[c3]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%203%20Optimal%20State%20Values%20and%20Bellman%20Optimality%20Equation.pdf
[s3]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L3-Bellman%20optimality%20equation.pdf
[l3]: https://www.youtube.com/watch?v=lXKY_Hyg4SQ&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=9
[c4]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%204%20Value%20Iteration%20and%20Policy%20Iteration.pdf
[s4]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L4-Value%20iteration%20and%20policy%20iteration.pdf
[l4]: https://www.youtube.com/watch?v=wMAVmLDIvQU&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=13
[c5]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%205%20Monte%20Carlo%20Methods.pdf
[s5]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L5-Monte%20Carlo%20method.pdf
[l5]: https://www.youtube.com/watch?v=DO1yXinAV_Q&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=16
[c6]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%206%20Stochastic%20Approximation.pdf
[s6]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L6-Stochastic%20approximation.pdf
[l6]: https://www.youtube.com/watch?v=1bMgejvWoAo&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=22
[c7]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%207%20Temporal-Difference%20Methods.pdf
[s7]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L7-Temporal-difference%20learning.pdf
[l7]: https://www.youtube.com/watch?v=u1X-7XX3dtI&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=29
[c8]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%208%20Value%20Function%20Methods.pdf
[s8]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L8-Value%20function%20methods.pdf
[l8]: https://www.youtube.com/watch?v=uJXcI8fcdWc&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=37
[c9]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%209%20Policy%20Gradient%20Methods.pdf
[s9]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L9-Policy%20gradient%20methods.pdf
[l9]: https://www.youtube.com/watch?v=mtFHOj83QSo&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=45
[c10]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/3%20-%20Chapter%2010%20Actor-Critic%20Methods.pdf
[s10]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/Lecture%20slides/slidesContinuouslyUpdated/L10-Actor%20Critic.pdf
[l10]: https://www.youtube.com/watch?v=kjCZAT5Wh80&list=PLEhdbSEZZbDaFWPX4gehhwB9vJZJ1DNm8&index=50
[app]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/4%20-%20Appendix.pdf
[errata]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/blob/main/5%20-%20Errata%20for%20the%20Springer%20version.pdf
[code]: https://github.com/MathFoundationRL/Book-Mathematical-Foundation-of-Reinforcement-Learning/tree/main/Code%20for%20grid%20world
