interface ASCIITextProps {
  text?: string;
  asciiFontSize?: number;
  textFontSize?: number;
  textColor?: string;
  planeBaseHeight?: number;
  enableWaves?: boolean;
}

declare const ASCIIText: (props: ASCIITextProps) => JSX.Element;
export default ASCIIText;
