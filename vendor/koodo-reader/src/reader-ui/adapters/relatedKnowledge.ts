import type { KnowledgeCardSummary } from '../../components/readerKnowledgeCenter/CreateCardPanel';
const tokens = (value: string) => {
  const normalized = value.toLowerCase().trim();
  const latin = normalized.match(/[a-z0-9]{2,}/g) || [];
  const chinese = (normalized.match(/[\u3400-\u9fff]+/g) || []).flatMap(part => {
    if (part.length < 2) return part ? [part] : [];
    return Array.from({
      length: part.length - 1
    }, (_, index) => part.slice(index, index + 2));
  });
  return new Set([...latin, ...chinese]);
};
const overlap = (left: Set<string>, right: Set<string>) => {
  let count = 0;
  left.forEach(token => {
    if (right.has(token)) count += 1;
  });
  return count;
};
export function rankedRelatedCards(card: KnowledgeCardSummary, allCards: KnowledgeCardSummary[]) {
  const tagSet = new Set(card.tags);
  const sourceSet = new Set(card.sourceBookKeys);
  const titleTokens = tokens(card.title);
  const statementTokens = tokens(card.statement);
  return allCards.filter(candidate => candidate.id !== card.id).map(candidate => {
    const sharedTags = candidate.tags.filter(tag => tagSet.has(tag)).length;
    const sharedSourceBooks = candidate.sourceBookKeys.filter(key => sourceSet.has(key)).length;
    const titleTokenOverlap = overlap(titleTokens, tokens(candidate.title));
    const statementTokenOverlap = overlap(statementTokens, tokens(candidate.statement));
    const score = sharedTags * 4 + sharedSourceBooks * 2 + titleTokenOverlap * 2 + statementTokenOverlap;
    return {
      candidate,
      score
    };
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score || b.candidate.updatedAt - a.candidate.updatedAt || a.candidate.id.localeCompare(b.candidate.id)).slice(0, 5);
}
/** Explicit relations remain reachable even when they have no recommendation overlap. */
export function visibleRelatedCards(card:KnowledgeCardSummary,allCards:KnowledgeCardSummary[]){
 const linked=card.relatedCardIds.map(id=>allCards.find(candidate=>candidate.id===id&&candidate.id!==card.id)).filter((candidate):candidate is KnowledgeCardSummary=>!!candidate);
 const ids=new Set(linked.map(candidate=>candidate.id));
 return [...linked.map(candidate=>({candidate,score:0})),...rankedRelatedCards(card,allCards).filter(row=>!ids.has(row.candidate.id))];
}
