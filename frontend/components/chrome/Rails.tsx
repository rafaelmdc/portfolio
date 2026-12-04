/** The board's DNA strands along both window edges: two columns of A/C/G/T
    that drift past, step aside for the footer and stand still under reduced
    motion. Pure decoration (the letters are not copy), so hidden from assistive
    technology and from phones. `position: fixed`, so it renders outside `.site`
    (its layout containment would trap fixed children). */
const LEFT =
  "5′ ATGGCCAAGCTTCAGCAGCAGCAGCAGCAAGGATCCATGCGTACGGGTACCTTGAGCTAGATGGCCAAGCTTCAGCAGCAGCAGCAGCAAGGATCCATGCGTACGGGTACCTTGAGCTAG 3′ ATGGCCAAGCTTCAGCAGCAGCAGCAGCAAGGATCCATGCGTACGGGTACCTTGAGCTAGATGGCCAAGCTTCAGCAGCAGCAGCAGCAAGGATCCATGCGTACGGGTACCTTGAGCTAG";
const RIGHT =
  "3′ TACCGGTTCGAAGTCGTCGTCGTCGTCGTTCCTAGGTACGCATGCCCATGGAACTCGATCTACCGGTTCGAAGTCGTCGTCGTCGTCGTTCCTAGGTACGCATGCCCATGGAACTCGATC 5′ TACCGGTTCGAAGTCGTCGTCGTCGTCGTTCCTAGGTACGCATGCCCATGGAACTCGATCTACCGGTTCGAAGTCGTCGTCGTCGTCGTTCCTAGGTACGCATGCCCATGGAACTCGATC";

export default function Rails() {
  return (
    <div className="rails" aria-hidden="true">
      <span className="rail rail-l">{LEFT}</span>
      <span className="rail rail-r">{RIGHT}</span>
    </div>
  );
}
