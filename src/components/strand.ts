/** The class that colours something by its strand: strand-number, strand-ratio, … */
export const strandClass = (s: string) => `strand-${s.split(' ')[0].toLowerCase()}`;
