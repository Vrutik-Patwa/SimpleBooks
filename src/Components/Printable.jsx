import { createPortal } from "react-dom";

// When printing, show only this sheet
const printStyles = `
  #print-sheet { display: none; }
  @media print {
    html, body { background: #fff !important; color-scheme: light; }
    body > *:not(#print-sheet) { display: none !important; }
    #print-sheet { display: block; }
  }
`;

const Printable = ({ children }) =>
  createPortal(
    <div id="print-sheet">
      <style>{printStyles}</style>
      {children}
    </div>,
    document.body,
  );

export default Printable;
