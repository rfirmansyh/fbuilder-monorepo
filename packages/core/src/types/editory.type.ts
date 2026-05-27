export type TSizes = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type TCardPadding = TSizes;

export type TBlockBasicType = 'paragraph' | 'button';
export type TBlockLayoutType = 'row' | 'container' | 'card';

export type TBlockTypes = TBlockBasicType | TBlockLayoutType;

export type TBlockBase = {
  children: Array<TBlock> | Array<{ text: string }>;
  start: number;
  end: number;
};
export type TBlockParagraph = TBlockBase & {
  type: 'paragraph';
};

export type TBlockCard = TBlockBase & {
  type: 'card';
  padding: TCardPadding;
};

export type TBlock = TBlockCard | TBlockParagraph;
