import React from 'react';
import type { KnowledgeCardSummary } from './CreateCardPanel';
import { KnowledgeSharePanel } from '../../reader-ui/knowledge/KnowledgeSharePanel';
import type { PublicKnowledgeSource } from '../../reader-ui/knowledge/portableMarkdown';
import { Button } from '../../reader-ui/primitives/Controls';
export default function KnowledgeCardExport({
  card,
  source
}: {
  card: KnowledgeCardSummary;
  source?: PublicKnowledgeSource;
}) {
  const [open, setOpen] = React.useState(false);
  const trigger = React.useRef<HTMLElement>(null);
  return <><Button ref={trigger} onClick={() => setOpen(true)}>分享知识卡</Button>{open && <KnowledgeSharePanel card={card} source={source} onClose={() => setOpen(false)} triggerRef={trigger} />}</>;
}
