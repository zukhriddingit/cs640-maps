"""Single source of the programs shown in the map. Writes data/programs.json.
Every program is transcribed from the slides, the sample midterm, or the named textbook example."""
import json
from pathlib import Path

P = {}
def add(key, zone, title, source, text, queries, note=''):
    P[key] = dict(zone=zone, title=title, source=source, text=text.strip() + '\n', queries=queries, note=note)

add('light', 'prop', 'Light bulb (slides 5–8)', 'Slides 5–8',
"""
switch_is_up.
power_is_on.
light_is_on :- switch_is_up, power_is_on.
""", ['light_is_on'])

add('pm510', 'prop', 'Example 5.10 / 5.11', 'PM Ex 5.10–5.11',
"""
a :- b, c.
d.
b :- d, e.
e.
b :- g, e.
f :- a, g.
c :- e.
""", ['a', 'f'])

add('pm512', 'prop', 'Example 5.12 search graph', 'PM Ex 5.12 · Fig 5.5',
"""
a :- b, c.
a :- g.
a :- h.
b :- j.
b :- k.
d :- m.
d :- p.
f :- m.
f :- p.
g :- m.
g :- f.
k :- m.
h :- m.
p.
""", ['a, d'])

add('pm513', 'prop', 'Example 5.13 loop', 'PM Ex 5.13',
"""
g :- a.
a :- b.
g :- c.
b :- a.
c.
""", ['g'])

add('house', 'prop', 'House wiring (Example 5.8)', 'PM Ex 5.8 · Fig 5.2',
"""
light_l1.
light_l2.
ok_l1.
ok_l2.
ok_cb1.
ok_cb2.
live_outside.
live_l1 :- live_w0.
live_w0 :- live_w1, up_s2.
live_w0 :- live_w2, down_s2.
live_w1 :- live_w3, up_s1.
live_w2 :- live_w3, down_s1.
live_l2 :- live_w4.
live_w4 :- live_w3, up_s3.
live_p1 :- live_w3.
live_w3 :- live_w5, ok_cb1.
live_p2 :- live_w6.
live_w6 :- live_w5, ok_cb2.
live_w5 :- live_outside.
lit_l1 :- light_l1, live_l1, ok_l1.
lit_l2 :- light_l2, live_l2, ok_l2.
down_s1.
up_s2.
up_s3.
""", ['lit_l2', 'lit_l1', 'light_l6'])

add('housebug', 'prop', 'House with a buggy rule (Example 5.15)', 'PM Ex 5.15 · Fig 5.6',
"""
light_l1.
light_l2.
ok_l1.
ok_l2.
ok_cb1.
ok_cb2.
live_outside.
live_l1 :- live_w0.
live_w0 :- live_w1, up_s2.
live_w0 :- live_w2, down_s2.
live_w1 :- live_w3, up_s3.
live_w2 :- live_w3, down_s1.
live_l2 :- live_w4.
live_w4 :- live_w3, up_s3.
live_p1 :- live_w3.
live_w3 :- live_w5, ok_cb1.
live_p2 :- live_w6.
live_w6 :- live_w5, ok_cb2.
live_w5 :- live_outside.
lit_l1 :- light_l1, live_l1, ok_l1.
lit_l2 :- light_l2, live_l2, ok_l2.
down_s1.
up_s2.
up_s3.
""", ['lit_l1'], 'The rule for live_w1 mentions up_s3 where the wiring needs up_s1.')

add('diagnosis', 'prop', 'Diagnosing the house (Fig 5.8)', 'PM Ex 5.21–5.24 · Fig 5.8',
"""
light_l1.
light_l2.
live_outside.
live_l1 :- live_w0.
live_w0 :- live_w1, up_s2, ok_s2.
live_w0 :- live_w2, down_s2, ok_s2.
live_w1 :- live_w3, up_s1, ok_s1.
live_w2 :- live_w3, down_s1, ok_s1.
live_l2 :- live_w4.
live_w4 :- live_w3, up_s3, ok_s3.
live_p1 :- live_w3.
live_w3 :- live_w5, ok_cb1.
live_p2 :- live_w6.
live_w6 :- live_w5, ok_cb2.
live_w5 :- live_outside.
lit_l1 :- light_l1, live_l1, ok_l1.
lit_l2 :- light_l2, live_l2, ok_l2.
false :- dark_l1, lit_l1.
false :- dark_l2, lit_l2.
assumable ok_cb1, ok_cb2, ok_s1, ok_s2, ok_s3, ok_l1, ok_l2.
up_s1.
up_s2.
up_s3.
dark_l1.
dark_l2.
""", ['false'])

add('alarm', 'prop', 'Alarm, fire, tampering (Example 5.32)', 'PM Ex 5.32',
"""
alarm :- tampering.
alarm :- fire.
smoke :- fire.
assumable tampering, fire.
""", ['alarm', 'alarm, smoke'])

add('wheeze', 'prop', 'Wheezing (Example 5.31)', 'PM Ex 5.31',
"""
bronchitis :- influenza.
bronchitis :- smokes.
coughing :- bronchitis.
wheezing :- bronchitis.
fever :- influenza.
fever :- infection.
sore_throat :- influenza.
false :- smokes, nonsmoker.
assumable smokes, nonsmoker, influenza, infection.
""", ['wheezing', 'wheezing, fever', 'wheezing, nonsmoker'])

add('pm529', 'prop', 'Negation as failure (Example 5.29)', 'PM Ex 5.29–5.30',
"""
p :- q, not r.
p :- s.
q :- not s.
r :- not t.
t.
s :- w.
""", ['p'])

add('family', 'rel', 'Facts and rules (slides 11–17)', 'Slides 11–17 · Clocksin & Mellish',
"""
likes(john,mary).
likes(mary,john).
valuable(gold).
female(jane).
owns(john,gold).
father(john,mary).
gives(john,book,mary).
parent(X,Y) :- father(X,Y).
parent(X,Y) :- mother(X,Y).
grandfather(X,Z) :- father(X,Y), parent(Y,Z).
""", ['likes(john,mary)', 'parent(john,patrick)', 'likes(john,X)', 'parent(X,mary)', 'gives(john,X,mary), valuable(X)'])

add('ancestor', 'rel', 'Sample midterm Q3: ancestor', 'Sample midterm · Question 3',
"""
ancestor(X,Z) :- ancestor(X,Y), ancestor(Y,Z).
ancestor(X,Y) :- parent(X,Y).
parent(X,Y) :- father(X,Y).
parent(X,Y) :- mother(X,Y).
father(john,jack).
father(jack,mary).
mother(mary,jim).
father(jim,john).
""", ['ancestor(mary,john)'])

add('ancestor2', 'rel', 'Ancestor, base clause first', 'Sample midterm Q3 · reordered',
"""
ancestor(X,Y) :- parent(X,Y).
ancestor(X,Z) :- ancestor(X,Y), ancestor(Y,Z).
parent(X,Y) :- father(X,Y).
parent(X,Y) :- mother(X,Y).
father(john,jack).
father(jack,mary).
mother(mary,jim).
father(jim,john).
""", ['ancestor(mary,john)', 'ancestor(mary,bob)'])

add('ancestor3', 'rel', 'Ancestor, right recursive', 'Sample midterm Q3 · rewritten',
"""
ancestor(X,Y) :- parent(X,Y).
ancestor(X,Z) :- parent(X,Y), ancestor(Y,Z).
parent(X,Y) :- father(X,Y).
parent(X,Y) :- mother(X,Y).
father(john,jack).
father(jack,mary).
mother(mary,jim).
father(jim,john).
""", ['ancestor(mary,john)', 'ancestor(mary,bob)'])

add('shakira', 'rel', 'Born in Colombia (Example 15.22)', 'PM Ex 15.22 · Fig 15.6',
"""
born_in(shakira,barranquilla).
born_in(P,L) :- part_of(S,L), born_in(P,S).
part_of(barranquilla,atlantico).
part_of(atlantico,colombia).
part_of(colombia,south_america).
""", ['born_in(P,colombia)'])

add('geo', 'rel', 'South America (Fig 15.2)', 'PM Ex 15.12 · Fig 15.2',
"""
language(argentina,spanish).
language(brazil,portuguese).
language(chile,spanish).
language(paraguay,spanish).
language(peru,spanish).
borders0(chile,peru).
borders0(argentina,chile).
borders0(brazil,peru).
borders0(argentina,brazil).
borders0(brazil,paraguay).
borders0(argentina,paraguay).
borders(X,Y) :- borders0(X,Y).
borders(X,Y) :- borders0(Y,X).
""", ['language(C,spanish)', 'borders0(paraguay,X)', 'borders(paraguay,X)', 'borders(X,Y)'])

add('penguin', 'rel', 'Birds and penguins (slides 22–23)', 'Slides 21–23 · PM §5.7',
"""
bird(tweety).
bird(pingu).
penguin(pingu).
cannot_fly(X) :- penguin(X).
can_fly(X) :- bird(X), not cannot_fly(X).
""", ['can_fly(tweety)', 'can_fly(pingu)', 'can_fly(X)'])

add('foo', 'rel', 'foo(X) :- not foo(X) (slide 21)', 'Slide 21 · PM §5.7',
"""
thing(a).
foo(X) :- thing(X), not foo(X).
""", ['foo(a)'])

add('flounder', 'rel', 'Floundering (Example 15.45)', 'PM Ex 15.45',
"""
p(X) :- not q(X), r(X).
q(a).
q(b).
r(d).
""", ['p(X)'])

add('occurs', 'rel', 'The occurs check (Example 15.29)', 'PM Ex 15.29',
"""
lt(X,s(X)).
""", ['lt(Y,Y)'])

add('append', 'rel', 'Lists with append (Example 15.30)', 'PM Ex 15.30–15.31',
"""
append(c(A,X),Y,c(A,Z)) :- append(X,Y,Z).
append(nil,Z,Z).
""", ['append(F,c(L,nil),c(l,c(i,c(s,c(t,nil)))))'])

add('fair', 'rel', 'Fairness (Example 15.28)', 'PM Ex 15.28',
"""
num(0).
num(s(N)) :- num(N).
a :- b.
b.
""", ['a', 'num(s(s(0)))'], 'Infinitely many consequences: bottom-up never reaches a fixed point. An unfair order applies the num rule forever and never derives a.')
P['fair']['infinite'] = True

add('smile', 'cyc', 'Is the parent smiling? (Lenat & Marcus Fig 1)', 'Lenat & Marcus §3 · Fig 1 · slide 27',
"""
% A0, the situation: person p, daughter d, walking event e, seen by p, first of its kind
person(p).
daughter(p,d).
sees(p,e).
action(e,walking).
performer(e,d).
first_walk(e,d).
% A6 a daughter is a child
child(X,Y) :- daughter(X,Y).
% A1 people love their children
loves(X,Y) :- person(X), child(X,Y).
% A4 a first step is a significant accomplishment
significant(E,Y) :- action(E,walking), performer(E,Y), first_walk(E,Y).
% A5 if you see an event, you know who performed it
knows_performer(X,E,Y) :- sees(X,E), performer(E,Y).
% A2 learning that someone you love accomplished something significant makes you happy
happy(X,E) :- loves(X,Y), knows_performer(X,E,Y), significant(E,Y).
% A3 when something makes you happy, you smile
smiling(X,E) :- happy(X,E).
% NQ, the negated question: p is not smiling during e
false :- smiling(p,e).
""", ['smiling(p,e)', 'false'],
'Skolem constants p, d, e stand for the witnesses in A0. The six rules are the paper’s A1–A6 in its own words; NQ is written as an integrity constraint.')

Path('data').mkdir(exist_ok=True)
Path('data/programs.json').write_text(json.dumps(P, indent=1, ensure_ascii=False))
print(len(P), 'programs')
