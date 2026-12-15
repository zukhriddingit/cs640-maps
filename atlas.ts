import './atlas.css'
import {familyHue,modeSwitch} from './engine/appearance.ts'
modeSwitch(document.querySelector('.atlas')!,document.querySelector('header')!,()=>{})
// One card per lecture. The picture is the map's own opening view, captured by tools/thumbs.mjs.
type Card=[slug:string,title:string,line:string,hue?:string]
const units:[name:string,about:string,cards:Card[]][]=[
  ['Search','Finding an answer by looking through possibilities.',[
    ['00-introduction','Introduction','Seventy years of AI on one ruler: four schools, two towers of search and data.','#47566B'],
    ['01-state-based-search','State-based search','One maze, every search algorithm, and the frontier each one keeps.','#1F7A8C'],
    ['02-constraint-satisfaction','Constraint satisfaction','Variables, domains and constraints: backtracking, pruning and arc consistency.','#6B4FA0'],
    ['03-rule-based-systems','Rule-based systems','Possible worlds, clauses and the chains of inference between them.','#A14A3B'],
    ['04-adversarial-search','Adversarial search','A game tree you can prune: minimax, alpha-beta and expectimax.','#3F7D4E']]],
  ['Planning','Choosing actions when the outcome is uncertain.',[
    ['05-sequential-decision-making','Sequential decision making','From one-shot bandits to plans: explore, exploit and look ahead.','#2F6DA8'],
    ['06-markov-decision-processes','Markov decision processes','States, actions, rewards and the Bellman equation, stacked by horizon.','#1E7F78'],
    ['07-optimizing-finite-mdps','Optimizing finite MDPs','Policy evaluation, policy iteration and value iteration, sweep by sweep.','#B5731C'],
    ['08-monte-carlo-methods','Monte Carlo methods','Learning values from whole episodes, and searching a tree by sampling.','#2E7D5B'],
    ['09-model-free-rl','Model-free reinforcement learning','TD error, Sarsa and Q-learning, one update at a time.','#8A3F7A'],
    ['10-policy-gradients','Policy gradients','Performance as a hill: REINFORCE, baselines and actor-critic climbing it.','#B4572A']]],
  ['Learning','Models fitted to data, from sequences to images.',[
    ['11-hidden-markov-models','Hidden Markov models','A trellis of hidden states: forward, Viterbi and the path they pick.','#4A4FA3'],
    ['12-neural-networks','Neural networks','A shallow network built floor by floor from its ten parameters.','#0F7C80'],
    ['13-training-neural-networks','Training neural networks','Losses as landscapes, and the optimizers that walk across them.','#A8791C'],
    ['14-convolutional-neural-networks','Convolutional neural networks','A trained tower that reads the digit you draw, layer by layer.','#5A7D2E'],
    ['15-recurrent-neural-networks','Recurrent neural networks','A character network unrolled through time, with the LSTM opened up.','#7A3E6E'],
    ['16-generative-models','Generative models','Noise above, data below: GANs, autoencoders and diffusion.','#A8425E'],
    ['17-controlling-generative-models','Controlling generative models','Two guidance towers that steer sampling toward what you asked for.','#3C6E9A']]],
  ['Reasoning','Language, and the models that reason in it.',[
    ['18-language-structure-and-ambiguity','Language structure and ambiguity','Grammars, parse charts and the sentences with more than one tree.'],
    ['19-classical-machine-translation','Classical machine translation','Alignments, phrase tables and the noisy channel.'],
    ['20-neural-sequence-modeling','Neural sequence modeling','Encoder, decoder and the attention between them.'],
    ['21-large-language-models','Large language models','A transformer, layer by layer, from tokens to the next word.'],
    ['22-reasoning-language-models','Reasoning language models','Chains of thought, search over them, and where they go wrong.'],
    ['23-neurosymbolic-reasoning','Neurosymbolic reasoning','Neural perception joined to symbolic proof.']]]
]
const host=document.querySelector('#atlas')!
units.forEach(([name,about,cards],u)=>{
  const part=document.createElement('section')
  part.innerHTML='<div class="unit"><span>Unit '+(u+1)+'</span><h2>'+name+'</h2><p>'+about+'</p><em>'+cards.length+' maps</em></div><div class="cards"></div>'
  for(const [slug,title,line,hue] of cards){
    const n=slug.slice(0,2),card=document.createElement('a')
    card.href='./cs640/'+slug+'/index.html'
    card.style.setProperty('--hue',hue??familyHue(n))
    card.innerHTML='<figure><img class="day" loading="lazy" alt="" src="./thumbs/'+slug+'-light.jpg"><img class="dusk" loading="lazy" alt="" src="./thumbs/'+slug+'-night.jpg"></figure><b>'+n+'</b><h3>'+title+'</h3><p>'+line+'</p>'
    part.querySelector('.cards')!.append(card)
  }
  host.append(part)
})
