// The PDF file takes its name from the page title
export const printAs = (title) => {
  const previous = document.title;
  document.title = title;
  window.print();
  document.title = previous;
};
