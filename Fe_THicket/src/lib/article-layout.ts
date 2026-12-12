export type ArticleImage = { id: string; offset: number; caption?: string };

export function splitArticle(body: string, images: ArticleImage[] = []) {
  let start = 0;
  const sections: { text: string; image?: ArticleImage }[] = images.map((image) => {
    const end = Math.max(start, Math.min(body.length, image.offset));
    const text = body.slice(start, end);
    start = end;
    return { text, image };
  });
  sections.push({ text: body.slice(start) });
  return sections;
}
