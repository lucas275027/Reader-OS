import React from 'react';
import {KnowledgeCards} from '../../reader-ui/knowledge/KnowledgeCards';
export default function KnowledgeCardList(props:React.ComponentProps<typeof KnowledgeCards>){return <KnowledgeCards {...props} layout="list"/>}
