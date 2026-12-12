import type { Format, Position } from '../types'

export type Style = 'Defensive' | 'Balanced' | 'Attacking' | 'Direct'
export type Level = 'Easy to learn' | 'Needs some practice' | 'For experienced teams'

export interface KeyRole {
  /** Slot ids in the preset, e.g. CM1 — highlighted on the diagram. */
  slots: string[]
  role: string
  why: string
}

export interface FormationGuide {
  id: string
  nickname: string
  /** One sentence: what it is. */
  inShort: string
  /** How it works on the pitch, in plain words. */
  howItPlays: string
  style: Style
  level: Level
  suits: string[]
  key: KeyRole[]
  strengths: string[]
  watchOut: string[]
  chooseWhen: string[]
  avoidWhen: string[]
}

const G: FormationGuide[] = [
  // 11-a-side
  {
    id: '4-4-2',
    nickname: 'The classic',
    inShort: 'Four defenders, four midfielders and two strikers in three flat lines. Everyone has heard of it, so it is the easiest shape to organise.',
    howItPlays: 'The back four and the midfield four stay in two lines and slide across the pitch together, following the ball. The wide midfielders run up and down their wing. Up front the two strikers work as a pair: one comes short for the ball while the other runs in behind.',
    style: 'Balanced',
    level: 'Easy to learn',
    suits: ['New or mixed-ability teams', 'Teams that rarely train together', 'Squads with two decent strikers'],
    key: [
      { slots: ['CM1', 'CM2'], role: 'The two central midfielders', why: 'They do the most running: winning the ball, then supporting attacks. If they get outnumbered, the middle of the pitch is lost.' },
      { slots: ['LM1', 'RM1'], role: 'The wide midfielders', why: 'They must track back and help their full-back, not just wait for the ball up the wing.' },
      { slots: ['ST1', 'ST2'], role: 'The strike pair', why: 'Two different types work best: one strong to hold the ball up, one quick to run behind.' },
    ],
    strengths: ['Simple jobs: everyone knows who to pick up', 'Covers the whole width of the pitch', 'Two strikers to press their defenders and share the goals'],
    watchOut: ['A team with three in central midfield can outnumber your two', 'Big gaps appear if the midfield drifts away from the defence', 'If wide midfielders don’t come back, the full-backs face two attackers'],
    chooseWhen: ['You are not sure what to pick', 'You have two strikers who like playing together', 'The opponent plays lots of long balls'],
    avoidWhen: ['The opponent passes well through the middle and your central midfielders are not very fit'],
  },
  {
    id: '4-3-3',
    nickname: 'Attack with width',
    inShort: 'Four at the back, three in midfield and three forwards stretching the pitch.',
    howItPlays: 'One holding midfielder sits just in front of the defence while the other two midfielders push on. The two wingers stay wide and high, then cut inside or cross to the striker. When you lose the ball, the front three chase their defenders straight away.',
    style: 'Attacking',
    level: 'Needs some practice',
    suits: ['Fit teams that like to attack', 'Squads with quick wingers', 'Teams that usually have more of the ball'],
    key: [
      { slots: ['CDM1'], role: 'The holding midfielder', why: 'The anchor. They stay in front of the back four so attacks can’t go straight through the middle. Pick someone disciplined, not the player who wants to score.' },
      { slots: ['LW1', 'RW1'], role: 'The wingers', why: 'They need pace and the confidence to take on a defender, and the energy to chase back when the ball is lost.' },
      { slots: ['LB1', 'RB1'], role: 'The full-backs', why: 'With wingers staying high, the full-backs are alone on the flanks in defence. They must be quick and alert.' },
    ],
    strengths: ['Lots of players near their goal', 'Three in midfield helps you control the middle', 'Pressing high wins the ball close to their goal'],
    watchOut: ['Very tiring for the front three: you need subs', 'Space behind the full-backs if they push on too', 'Falls apart if the holding midfielder wanders forward'],
    chooseWhen: ['You are the stronger side and expect plenty of the ball', 'You have quick, tricky wide players'],
    avoidWhen: ['You are short of fitness or subs', 'The opponent has fast wingers who will attack your full-backs'],
  },
  {
    id: '4-2-3-1',
    nickname: 'Solid but creative',
    inShort: 'Two holding midfielders protect the defence, and three creative players support one striker.',
    howItPlays: 'The two holding midfielders rarely go forward at the same time. The number 10 (attacking midfielder) drifts into space behind the striker looking for the killer pass, and the wide players come inside to join in. When defending, the wide players drop back to make a 4-4-1-1.',
    style: 'Balanced',
    level: 'Needs some practice',
    suits: ['Teams with one strong striker and one clever passer', 'Sides that want to be hard to beat but still create chances'],
    key: [
      { slots: ['CDM1', 'CDM2'], role: 'The two holding midfielders', why: 'The shield in front of the defence. One can step up to win the ball while the other covers.' },
      { slots: ['CAM1'], role: 'The number 10', why: 'Your best passer. Most chances should come through them, so they need to want the ball.' },
      { slots: ['ST1'], role: 'The lone striker', why: 'Often alone up front. Needs to hold the ball up with their back to goal until the others arrive.' },
    ],
    strengths: ['Well balanced between defending and attacking', 'Double protection in front of the back four', 'Plenty of ways to create chances'],
    watchOut: ['The striker gets isolated if the three behind don’t get forward', 'Doesn’t work without a genuine playmaker in the middle'],
    chooseWhen: ['You have a stand-out creative midfielder', 'You want safety without just defending all game'],
    avoidWhen: ['Your striker is small and needs a partner to play off', 'Nobody in the squad likes playing as the number 10'],
  },
  {
    id: '4-1-4-1',
    nickname: 'Hard to break down',
    inShort: 'A holding midfielder sits between a back four and a midfield four, with one striker.',
    howItPlays: 'Without the ball, the midfield four and back four stay close together and the holding midfielder plugs the gap between them, leaving no space to play through. With the ball, the central midfielders take turns to join the striker.',
    style: 'Defensive',
    level: 'Needs some practice',
    suits: ['Teams facing stronger opponents', 'Disciplined, hard-working sides', 'Protecting a lead'],
    key: [
      { slots: ['CDM1'], role: 'The holding midfielder', why: 'Fills the space between defence and midfield. The most important defensive job in the team.' },
      { slots: ['CM1', 'CM2'], role: 'The central midfielders', why: 'They must defend first, then run forward to support the striker. Lots of running.' },
      { slots: ['ST1'], role: 'The striker', why: 'Works alone, so must chase defenders and keep the ball long enough for help to arrive.' },
    ],
    strengths: ['Very hard to play through the middle', 'Five across midfield', 'Good for winning the ball and counter-attacking'],
    watchOut: ['Can lack attacking punch', 'The striker can feel lonely', 'Midfielders must run hard to support attacks'],
    chooseWhen: ['The opponent is better than you', 'You are protecting a lead', 'You have more midfielders than forwards'],
    avoidWhen: ['You are behind and need goals'],
  },
  {
    id: '3-5-2',
    nickname: 'Wing-backs and a strike pair',
    inShort: 'Three centre-backs, five across midfield with wing-backs on the flanks, and two strikers.',
    howItPlays: 'The wing-backs do the job of a full-back and a winger: up the pitch to attack, then back to make a back five when defending. The three centre-backs give cover, and the midfield three controls the middle.',
    style: 'Balanced',
    level: 'For experienced teams',
    suits: ['Squads with several centre-backs and very fit wide players', 'Teams short of wingers but with two strikers'],
    key: [
      { slots: ['LWB1', 'RWB1'], role: 'The wing-backs', why: 'The hardest-working players on the pitch. If they tire, the whole shape breaks, so plan to sub them.' },
      { slots: ['CB1', 'CB2', 'CB3'], role: 'The three centre-backs', why: 'They must talk to each other constantly. The outside two step out wide to cover when the wing-backs are up the pitch.' },
      { slots: ['CDM1'], role: 'The holding midfielder', why: 'Sits in front of the back three and starts attacks.' },
    ],
    strengths: ['Lots of players in midfield', 'Two strikers', 'Can become a back five when under pressure'],
    watchOut: ['Huge running for the wing-backs', 'Teams with good wingers attack the space behind the wing-backs', 'Confusing if players haven’t practised it'],
    chooseWhen: ['You have three good centre-backs and two fit wing-backs', 'The opponent plays with two strikers'],
    avoidWhen: ['You have no subs or the team is unfit', 'Players are new to each other'],
  },
  {
    id: '3-4-3',
    nickname: 'All-out attack',
    inShort: 'Three at the back, four in midfield and three forwards. The most attacking shape here.',
    howItPlays: 'The wide midfielders cover the whole flank, and the front three press high. You will have lots of players in attack but be thin at the back, so the ball must be won back quickly.',
    style: 'Attacking',
    level: 'For experienced teams',
    suits: ['Teams much stronger than the opponent', 'Chasing a game late on'],
    key: [
      { slots: ['CM1', 'CM2'], role: 'The two central midfielders', why: 'Only two in the middle. They must cover a lot of ground and not both go forward.' },
      { slots: ['LM1', 'RM1'], role: 'The wide midfielders', why: 'They defend the flank alone, so they must get back every time.' },
      { slots: ['CB1', 'CB2', 'CB3'], role: 'The back three', why: 'Will often defend one-on-one, so they need pace and calm heads.' },
    ],
    strengths: ['Lots of attackers', 'Strong high press', 'Overloads a weak defence'],
    watchOut: ['Easy to counter-attack against', 'The midfield two can be outnumbered'],
    chooseWhen: ['You are losing late and need goals', 'You are far stronger than the opposition'],
    avoidWhen: ['As your everyday shape', 'The opponent is quick on the counter-attack'],
  },
  {
    id: '5-3-2',
    nickname: 'Defend first',
    inShort: 'Five defenders, three central midfielders and two strikers. Built to stop goals before anything else.',
    howItPlays: 'The back five sits deep and the midfield three screens it. The wing-backs only go forward when it is safe. When you win the ball, get it quickly to the two strikers.',
    style: 'Defensive',
    level: 'Easy to learn',
    suits: ['Teams conceding too many goals', 'Playing a much stronger side', 'Protecting a lead'],
    key: [
      { slots: ['CB1', 'CB2', 'CB3'], role: 'The three centre-backs', why: 'Win headers and clear the ball. Simple, but they must stay switched on all game.' },
      { slots: ['ST1', 'ST2'], role: 'The two strikers', why: 'They give the team a way out: hold the ball up or run into the channels so everyone can move up.' },
      { slots: ['LWB1', 'RWB1'], role: 'The wing-backs', why: 'Defend first. Only attack when the ball is safe.' },
    ],
    strengths: ['Very hard to score against, especially from crosses', 'Simple defensive jobs', 'Two strikers for counter-attacks'],
    watchOut: ['You can end up defending the whole game', 'Few players get forward to support the strikers'],
    chooseWhen: ['You keep losing heavily', 'You are playing the top team', 'You are protecting a lead'],
    avoidWhen: ['You need to win and expect to have the ball'],
  },

  // 9-a-side
  {
    id: '3-3-2',
    nickname: 'The all-rounder',
    inShort: 'Three defenders, three midfielders and two strikers. The 9-a-side version of the classic 4-4-2.',
    howItPlays: 'Three lines that move together. The wide midfielders cover their wings up and down, and the centre midfielder links defence to the two strikers.',
    style: 'Balanced',
    level: 'Easy to learn',
    suits: ['New or mixed-ability teams', 'Squads with two strikers'],
    key: [
      { slots: ['CM1'], role: 'The central midfielder', why: 'The only player in the middle. Pick your fittest player who can tackle and pass.' },
      { slots: ['CB1'], role: 'The centre-back', why: 'Organises the back three and covers behind the full-backs.' },
    ],
    strengths: ['Simple and balanced', 'Covers the width of the pitch', 'Two strikers up front'],
    watchOut: ['The lone central midfielder can be overrun by a team with two in the middle'],
    chooseWhen: ['You are not sure what to pick', 'You want an even game'],
    avoidWhen: ['The opponent packs the middle of the pitch'],
  },
  {
    id: '3-2-3',
    nickname: 'Attacking width',
    inShort: 'Three at the back, two central midfielders and three forwards.',
    howItPlays: 'The two midfielders control the middle while the wingers stay wide to stretch the opponent. The striker stays central to finish crosses.',
    style: 'Attacking',
    level: 'Needs some practice',
    suits: ['Teams with quick wingers', 'Teams that like to attack'],
    key: [
      { slots: ['CM1', 'CM2'], role: 'The two central midfielders', why: 'They must cover the whole middle and protect the back three.' },
      { slots: ['LW1', 'RW1'], role: 'The wingers', why: 'Provide pace and crosses, and must help defend when the ball is lost.' },
    ],
    strengths: ['Lots of attacking options', 'Good balance in central midfield'],
    watchOut: ['Leaves the defence exposed if wingers don’t track back'],
    chooseWhen: ['You have quick wide players', 'You expect plenty of the ball'],
    avoidWhen: ['The opponent is stronger than you'],
  },
  {
    id: '2-4-2',
    nickname: 'Midfield heavy',
    inShort: 'Only two defenders, four midfielders and two strikers.',
    howItPlays: 'Four midfielders win the battle for the ball in the middle. The two centre-backs must be quick and calm because they are often one-on-one.',
    style: 'Attacking',
    level: 'Needs some practice',
    suits: ['Teams with lots of midfielders', 'Opponents who play one striker'],
    key: [
      { slots: ['CB1', 'CB2'], role: 'The two centre-backs', why: 'Often defending one-on-one, so they need pace and good decisions.' },
      { slots: ['CM1', 'CM2'], role: 'The central midfielders', why: 'One should always stay back to help the defenders.' },
    ],
    strengths: ['Dominates the middle of the pitch', 'Lots of players to attack with'],
    watchOut: ['Only two defenders: easy to counter-attack'],
    chooseWhen: ['The opponent plays with one striker', 'You have more midfielders than defenders'],
    avoidWhen: ['The opponent has quick strikers'],
  },
  {
    id: '3-1-3-1',
    nickname: 'The diamond',
    inShort: 'Three defenders, a holding midfielder, three further forward and one striker.',
    howItPlays: 'The holding midfielder protects the back three, the attacking midfielder creates chances, and the wide players cover the wings.',
    style: 'Balanced',
    level: 'Needs some practice',
    suits: ['Teams conceding too many', 'Teams with a creative passer'],
    key: [
      { slots: ['CDM1'], role: 'The holding midfielder', why: 'Shields the defence. The most important defensive job.' },
      { slots: ['CAM1'], role: 'The attacking midfielder', why: 'Your creator: links midfield to the striker.' },
    ],
    strengths: ['Strong in the middle', 'Protects the defence well'],
    watchOut: ['The lone striker can be isolated'],
    chooseWhen: ['You need to tighten up', 'You have a good playmaker'],
    avoidWhen: ['You have two strikers who play best together'],
  },

  // 7-a-side
  {
    id: '2-3-1',
    nickname: 'The standard',
    inShort: 'Two defenders, three midfielders and one striker. The most common 7-a-side shape.',
    howItPlays: 'The three midfielders do most of the work: the wide two cover the flanks and the central one links play. The striker holds the ball up for support to arrive.',
    style: 'Balanced',
    level: 'Easy to learn',
    suits: ['Most teams, especially new ones'],
    key: [
      { slots: ['CM1'], role: 'The central midfielder', why: 'Connects everything. Needs to pass well and get back to help the two defenders.' },
      { slots: ['LM1', 'RM1'], role: 'The wide midfielders', why: 'Must get back to defend, or the two defenders are outnumbered.' },
    ],
    strengths: ['Balanced and simple', 'Easy for new players to understand'],
    watchOut: ['The two defenders can be exposed if wide midfielders stay forward'],
    chooseWhen: ['You are not sure what to pick'],
    avoidWhen: ['The opponent is much stronger and attacks with lots of players'],
  },
  {
    id: '3-2-1',
    nickname: 'Safe and steady',
    inShort: 'Three defenders, two midfielders and one striker.',
    howItPlays: 'The back three keeps things tight while the two midfielders move the ball forward to the striker.',
    style: 'Defensive',
    level: 'Easy to learn',
    suits: ['Teams conceding too many', 'Playing a stronger side'],
    key: [
      { slots: ['CM1', 'CM2'], role: 'The two midfielders', why: 'They must cover the whole width and support the striker.' },
      { slots: ['ST1'], role: 'The striker', why: 'Often alone, so must hold the ball until help comes.' },
    ],
    strengths: ['Solid at the back', 'Simple jobs for everyone'],
    watchOut: ['Can struggle to create chances'],
    chooseWhen: ['You need to stop conceding'],
    avoidWhen: ['You need goals'],
  },
  {
    id: '2-1-2-1',
    nickname: 'The diamond',
    inShort: 'Two defenders, a holding midfielder, two wide midfielders and one striker.',
    howItPlays: 'The holding midfielder protects the defence while the two wide midfielders push forward to support the striker.',
    style: 'Balanced',
    level: 'Needs some practice',
    suits: ['Teams with good passers', 'Teams that like to keep the ball'],
    key: [
      { slots: ['CDM1'], role: 'The holding midfielder', why: 'The key player: protects the defence and starts attacks.' },
      { slots: ['LM1', 'RM1'], role: 'The wide midfielders', why: 'Must attack and defend, so they need lots of energy.' },
    ],
    strengths: ['Good balance', 'Strong through the middle'],
    watchOut: ['Hard work for the wide players'],
    chooseWhen: ['You have a reliable holding midfielder'],
    avoidWhen: ['Your wide players are not very fit'],
  },
  {
    id: '3-1-2',
    nickname: 'Two up top',
    inShort: 'Three defenders, one midfielder and two strikers.',
    howItPlays: 'Defend with three, then get the ball forward quickly to two strikers. The lone midfielder links the two halves.',
    style: 'Direct',
    level: 'Needs some practice',
    suits: ['Teams with two good strikers', 'Teams that like quick, direct football'],
    key: [
      { slots: ['CM1'], role: 'The lone midfielder', why: 'Covers a huge area. Needs to be your fittest player.' },
      { slots: ['ST1', 'ST2'], role: 'The two strikers', why: 'Must work together and press the opponent’s defenders.' },
    ],
    strengths: ['Strong at the back and up front', 'Good for counter-attacks'],
    watchOut: ['The midfield can be outnumbered'],
    chooseWhen: ['You have two strikers', 'You want to play direct'],
    avoidWhen: ['The opponent controls the midfield'],
  },
]

const BY_ID = new Map(G.map((g) => [g.id, g]))
export const guideFor = (id: string): FormationGuide | undefined => BY_ID.get(id)

/** "If your team… try…" quick picker per format. */
export const QUICK_PICK: Record<Format, { if: string; pick: string[] }[]> = {
  11: [
    { if: 'is new, or you’re not sure', pick: ['4-4-2'] },
    { if: 'keeps conceding lots of goals', pick: ['5-3-2', '4-1-4-1'] },
    { if: 'is fitter and better than the opponent', pick: ['4-3-3'] },
    { if: 'has one strong striker and one clever passer', pick: ['4-2-3-1'] },
    { if: 'has three centre-backs and fit wide players', pick: ['3-5-2'] },
    { if: 'is losing late and needs goals', pick: ['3-4-3'] },
  ],
  9: [
    { if: 'is new, or you’re not sure', pick: ['3-3-2'] },
    { if: 'keeps conceding lots of goals', pick: ['3-1-3-1'] },
    { if: 'has quick wingers', pick: ['3-2-3'] },
    { if: 'faces a team with one striker', pick: ['2-4-2'] },
  ],
  7: [
    { if: 'is new, or you’re not sure', pick: ['2-3-1'] },
    { if: 'keeps conceding lots of goals', pick: ['3-2-1'] },
    { if: 'has good passers', pick: ['2-1-2-1'] },
    { if: 'has two good strikers', pick: ['3-1-2'] },
  ],
}

/** Plain-language job description for each position. */
export const POSITION_JOB: Record<Position, string> = {
  GK: 'Stops shots, catches crosses and organises the defence by talking.',
  CB: 'Stays central in front of the goal. Wins headers, tackles and blocks shots.',
  LB: 'Defends the left side. Can run forward to help attacks when it’s safe.',
  RB: 'Defends the right side. Can run forward to help attacks when it’s safe.',
  LWB: 'Covers the whole left side: defender and winger in one. Lots of running.',
  RWB: 'Covers the whole right side: defender and winger in one. Lots of running.',
  CDM: 'Sits in front of the defence, breaks up attacks and passes simply.',
  CM: 'Works box to box: helps defend, then carries or passes the ball forward.',
  CAM: 'Plays behind the strikers and creates chances with passes and shots.',
  LM: 'Runs up and down the left side, attacking and tracking back.',
  RM: 'Runs up and down the right side, attacking and tracking back.',
  LW: 'Stays high on the left, takes on defenders, crosses or cuts in to shoot.',
  RW: 'Stays high on the right, takes on defenders, crosses or cuts in to shoot.',
  ST: 'Scores goals. Holds the ball up and chases defenders.',
}
