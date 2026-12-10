export function isRepeatedInsertion(content: string, oldString: string, newString: string): boolean {
  const isInsertion = oldString.length > 0 && newString.length > oldString.length && newString.includes(oldString);
  return isInsertion && content.includes(newString);
}
