export const PRIMARY_CATEGORIES=['思维与战略','政治与制度','经济与商业'] as const;
export type PrimaryCategory=typeof PRIMARY_CATEGORIES[number]|'未分类';
export const validPrimaryCategory=(v:unknown):v is PrimaryCategory=>typeof v==='string'&&[...PRIMARY_CATEGORIES,'未分类'].includes(v);
export const validCategoryFields=(v:any)=> (v.primaryCategory===undefined||validPrimaryCategory(v.primaryCategory))&&(v.categorySource===undefined||(v.primaryCategory!==undefined&&['manual','ai'].includes(v.categorySource)));
