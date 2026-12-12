/**
 * Method cards: how to answer each kind of question, in a few short steps.
 * Shown on the question type's page and, folded away, in practice.
 *
 * Written in our own words for students: 3 to 6 steps, each one short and
 * general (no numbers from a particular question), plus an optional "watch
 * out" for the commonest slip. Steps may contain $…$ maths.
 */
export interface Method {
  steps: string[];
  watch?: string;
}

export const METHODS: Record<string, Method> = {
  'geom-right-trig': {
    steps: [
      'Label the sides from the angle you know or want: hypotenuse (opposite the right angle), opposite, adjacent.',
      'Pick the ratio that uses the two sides involved: SOH ($\\sin = \\frac{O}{H}$), CAH ($\\cos = \\frac{A}{H}$) or TOA ($\\tan = \\frac{O}{A}$).',
      'Substitute and rearrange. A missing side on top: multiply. A missing side underneath: divide.',
      'For a missing angle, use the inverse: $\\sin^{-1}$, $\\cos^{-1}$ or $\\tan^{-1}$.',
      'Round only at the end, to the accuracy asked for.',
    ],
    watch: 'Check your calculator is in degrees, not radians.',
  },
  'geom-exact-trig': {
    steps: [
      'Learn the exact values of $\\sin$, $\\cos$ and $\\tan$ for $0°$, $30°$, $45°$, $60°$ and $90°$.',
      'To solve an equation such as $2\\sin x = 1$, rearrange to $\\sin x = \\dots$, then match the exact value.',
      'The graphs of $\\sin x$ and $\\cos x$ repeat every $360°$ and are symmetrical: use the symmetry to find other solutions.',
      'In a triangle split by a height, find the height in one right-angled triangle, then use it in the other.',
      'Keep surds exact and simplify at the end.',
    ],
    watch: '$\\sin^2 x$ means $(\\sin x)^2$: square the whole exact value, surd and denominator.',
  },
  'geom-sine-cosine-rule': {
    steps: [
      'Label the sides $a$, $b$, $c$ and the angle opposite each side $A$, $B$, $C$.',
      'A side and the angle opposite it known? Use the sine rule: $\\frac{a}{\\sin A} = \\frac{b}{\\sin B}$.',
      'Two sides and the angle between them, or all three sides? Use the cosine rule: $a^2 = b^2 + c^2 - 2bc\\cos A$.',
      'For area, use $\\frac{1}{2}ab\\sin C$ with two sides and the angle between them.',
      'Keep full accuracy in your calculator between steps, and round at the end.',
    ],
    watch: 'In the cosine rule, work out $2bc\\cos A$ first and subtract it. Don’t subtract $2bc$ and then multiply.',
  },
  'alg-simultaneous-context': {
    steps: [
      'Choose a letter for each unknown, for example $a$ for the price of an adult ticket.',
      'Write one equation for each fact in the question.',
      'Make the coefficients of one letter match by multiplying an equation, then add or subtract to remove that letter.',
      'Solve for the letter that is left, then substitute back to find the other.',
      'Check both values in the original facts, and answer in context with units.',
    ],
    watch: 'Same signs: subtract. Different signs: add.',
  },
  'alg-completing-square': {
    steps: [
      'If the $x^2$ term has a number in front, take it out as a factor first.',
      'Halve the coefficient of $x$: $x^2 + bx$ becomes $(x + \\frac{b}{2})^2 - (\\frac{b}{2})^2$.',
      'Add the constant term and simplify to get the form $(x + p)^2 + q$.',
      'The turning point is at $(-p, q)$, and the minimum value is $q$.',
    ],
    watch: 'The turning point’s $x$-coordinate has the opposite sign to the number in the bracket.',
  },
  'prob-tree-diagram': {
    steps: [
      'Draw a branch for each outcome at each stage, and write its probability on the branch.',
      'The branches from one point must add up to 1.',
      'Multiply along the branches to find the probability of one route.',
      'Add the probabilities of all the routes that fit what the question asks.',
    ],
    watch: '“At least one” is often quickest as 1 minus the probability of none.',
  },
  'stats-histogram': {
    steps: [
      'On a histogram the area of each bar shows the frequency, not its height.',
      'Frequency density = frequency ÷ class width.',
      'To read a frequency, multiply the frequency density by the class width.',
      'For part of a class, take the matching fraction of that bar’s area.',
    ],
    watch: 'Check the class widths: they are often different.',
  },
  'ratio-speed-journey': {
    steps: [
      'Write down the formula triangle: speed = distance ÷ time.',
      'Put every time in hours (or every speed in the same units) before you calculate: 15 minutes is $0.25$ hours.',
      'For a journey in parts, find the total distance and the total time.',
      'Average speed = total distance ÷ total time.',
    ],
    watch: 'Don’t average the two speeds. That only works when the times are equal.',
  },
  'ratio-best-buy': {
    steps: [
      'Find a fair comparison: the cost of one unit (per gram, per ml) or the amount you get per pound.',
      'Work out the same measure for every option, in the same units.',
      'Apply any offer first, for example “3 for 2” or a percentage off.',
      'State which is the best value and show the figures that prove it.',
    ],
  },
  'geom-sectors': {
    steps: [
      'A sector is a fraction of a circle: $\\frac{\\theta}{360}$ of the whole circle.',
      'Arc length $= \\frac{\\theta}{360} \\times 2\\pi r$.',
      'Sector area $= \\frac{\\theta}{360} \\times \\pi r^2$.',
      'For the perimeter, add the two radii to the arc length.',
    ],
    watch: 'Use the radius, not the diameter, in $\\pi r^2$.',
  },
  'num-bounds': {
    steps: [
      'Find the bounds of each measurement: half the unit it was rounded to, either side.',
      'Decide which bound of each value gives the biggest (or smallest) answer.',
      'To make a division largest, divide the upper bound by the lower bound.',
      'Calculate, then give your answer to a sensible accuracy and say why if asked.',
    ],
    watch: 'For a subtraction, the largest answer is upper bound minus lower bound.',
  },
  'ratio-interest-compare': {
    steps: [
      'Simple interest: the same amount is added each year, $r\\%$ of the original.',
      'Compound interest: multiply by $(1 + \\frac{r}{100})$ once for each year.',
      'Work out the final amount for each option in the same way.',
      'Compare the totals and answer the question, with the difference if asked.',
    ],
    watch: 'Compound interest uses a power: $P \\times 1.04^5$, not $P \\times 1.04 \\times 5$.',
  },
  'geom-similarity': {
    steps: [
      'Match up corresponding sides: the ones in the same position in each shape.',
      'Find the scale factor: a side on the new shape ÷ the matching side on the old.',
      'Lengths multiply by the scale factor $k$, areas by $k^2$ and volumes by $k^3$.',
      'To go back the other way, divide by the scale factor.',
    ],
    watch: 'Using the length scale factor for an area or a volume is the commonest slip.',
  },
  'num-lcm-problems': {
    steps: [
      'Decide what you are looking for: things happening together again, or packs that give the same total, both mean a common multiple.',
      'List the multiples of each number, or write each number as a product of primes.',
      'The lowest common multiple (LCM) is the first number in every list, or the product of the highest power of each prime.',
      'Answer the question asked: turn the LCM into a time, a number of packs or a cost.',
    ],
    watch: 'Multiplying the numbers together gives a common multiple, but not always the lowest one.',
  },
  'num-hcf-problems': {
    steps: [
      'Spot the clue: the largest equal groups, pieces or bags with nothing left over means a common factor.',
      'List the factors of each number, or write each number as a product of primes.',
      'The highest common factor (HCF) is the biggest factor in every list, or the product of the lowest power of each shared prime.',
      'Use the HCF to answer the question, for example dividing each amount by it to count the pieces.',
    ],
    watch: 'The HCF can be no bigger than the smallest number. If yours is bigger, you have found a multiple.',
  },
  'ratio-reverse-percentage': {
    steps: [
      'Decide whether the amount you are given is before or after the change. Reverse percentage questions give you the amount after.',
      'Write the amount after as a percentage of the original: an increase of $r\\%$ gives $(100 + r)\\%$, a decrease gives $(100 - r)\\%$.',
      'Turn that percentage into a multiplier, for example $115\\% = 1.15$.',
      'Divide the amount after by the multiplier to get back to the original.',
      'Check: apply the change to your answer and you should get the amount you were given.',
    ],
    watch: 'Taking the percentage off the new amount does not undo it, because the percentage was of the original.',
  },
  'stats-combined-mean': {
    steps: [
      'For each group, work out the total: number in the group × the group’s mean.',
      'Add the totals to get the total for everyone.',
      'Divide by the total number of people (or items) in all the groups.',
      'To find a missing mean, work backwards: total for everyone − total for the known group, then divide by the size of the other group.',
    ],
    watch: 'Adding the means and halving only works when the groups are the same size.',
  },
  'prob-without-replacement': {
    steps: [
      'Write down how many of each kind there are, and the total.',
      'For the first pick, the probability is (number of that kind) ÷ (total).',
      'For the second pick, take one away from that kind (if it was taken) and one away from the total.',
      'Multiply along each way the outcome can happen, then add the different ways.',
    ],
    watch: 'Without replacement, the second fraction has a smaller denominator: one fewer item is left.',
  },
  'geom-regular-polygons': {
    steps: [
      'The exterior angles of any polygon add up to $360°$.',
      'In a regular polygon with $n$ sides, each exterior angle is $360° \\div n$.',
      'Each interior angle is $180°$ − the exterior angle, because they lie on a straight line.',
      'To find the number of sides from an angle, find the exterior angle first, then work out $360° \\div$ exterior angle.',
    ],
    watch: 'Divide $360°$ by the exterior angle, not the interior angle.',
  },

  // ── Algebra ──────────────────────────────────────────────────────────
  'alg-fractions-combine': {
    steps: [
      'Find a common denominator: for two different brackets it is their product. If one denominator already contains the other, use the bigger one.',
      'Multiply the top of each fraction by whatever its bottom was multiplied by.',
      'Add or subtract the numerators, keeping them in brackets, then expand and collect like terms. Leave the denominator factorised.',
      'Factorise the numerator if you can, and cancel any bracket that is also in the denominator.',
      'To find unknown numerators, combine the fractions with the letters in, then compare the $x$ terms and the number terms on each side.',
    ],
    watch: 'When subtracting, put the second numerator in brackets so every term in it changes sign.',
  },
  'alg-algebraic-fractions': {
    steps: [
      'To simplify, factorise the top and the bottom fully, using the difference of two squares where you can.',
      'Cancel factors that are whole brackets (or whole terms like $x$) on both the top and the bottom.',
      'To multiply fractions, factorise everything first, cancel, then multiply the tops and multiply the bottoms.',
      'To solve an equation, multiply every term by each denominator to clear the fractions.',
      'Expand, collect everything on one side to get a quadratic equal to 0, then factorise or use the formula.',
    ],
    watch: 'You can only cancel whole brackets, never single terms inside a bracket.',
  },
  'alg-algebraic-proof': {
    steps: [
      'Write the numbers in algebra: any whole number $n$, an even number $2n$, an odd number $2n + 1$, consecutive numbers $n$ and $n + 1$.',
      'Form the expression the statement is about, using brackets.',
      'Expand carefully and collect like terms.',
      'Factorise to show the property: a multiple of 8 is $8 \\times$ (a whole number), and an odd number is $2 \\times$ (a whole number) $+ 1$.',
      'Finish with a sentence that says what you have shown and why.',
    ],
    watch: 'Trying a few numbers is not a proof: the algebra must work for every value of $n$.',
  },
  'alg-triple-brackets': {
    steps: [
      'Expand two of the brackets first and simplify to get a quadratic.',
      'Multiply every term of the quadratic by each term in the third bracket.',
      'Collect like terms and write the answer in order of powers: $x^3$, $x^2$, $x$, then the number.',
      'For an identity, expand the left side fully, then match the coefficients of each power of $x$ and the number terms to find the unknowns.',
    ],
    watch: 'Take care with signs when you multiply by a negative term.',
  },
  'alg-shape-expressions': {
    steps: [
      'Write an expression for what you are told about: the perimeter is all the sides added, the area of a rectangle is length × width.',
      'Use the fact given (a total, two perimeters equal, or one more than another) to form an equation.',
      'Collect like terms and solve for $x$. If there is an $x^2$ term, rearrange to $= 0$ and factorise.',
      'Substitute $x$ back to find each length, rejecting any value that makes a length negative.',
      'Work out what the question asks, such as an area, and check against the facts you were given.',
    ],
    watch: 'A rectangle has two lengths and two widths, so its perimeter is $2l + 2w$.',
  },
  'alg-equal-cost': {
    steps: [
      'Write the total cost of each option, for example a fixed fee plus the cost per month × the number of months.',
      'Work out any cost you can find straight away, such as a deposit plus all the payments, or a fraction off a price.',
      'Set the two costs equal (or use $<$ for “cheaper”) and solve for the unknown.',
      'For a percentage off, find the amount taken off as a percentage of the original price.',
      'For “the least number of months”, round up to the next whole number and check it.',
    ],
    watch: 'Two reductions in a row do not add: $k\\%$ off then $j\\%$ off is not $(k + j)\\%$ off.',
  },
  'alg-sequence-explain': {
    steps: [
      'Find the common difference: the amount added (or taken away) each time.',
      'For the next term, add the difference. For a later term, add it (term number − 1) times, or use the $n$th term.',
      'The $n$th term is (difference)$n$ + (the term before the first term).',
      'To decide if a number is in the sequence, set the $n$th term equal to it and solve: $n$ must be a whole number.',
      'For the first negative term or the biggest pattern you can make, use an inequality and round to the right whole number.',
    ],
    watch: 'The number in front of $n$ is the difference, but you still need the right number on the end.',
  },
  'alg-rearranging': {
    steps: [
      'Undo what has been done to the new subject in reverse order, doing the same to both sides.',
      'Square both sides to undo a square root; multiply both sides by the denominator to clear a fraction.',
      'If the subject appears more than once, expand any brackets and move every term containing it to one side.',
      'Factorise it out, then divide by the bracket.',
      'Substitute values only after rearranging, if the question asks.',
    ],
    watch: 'Factorise so the subject appears only once before you divide.',
  },
  'alg-rule-reverse': {
    steps: [
      'Forwards: apply the rule step by step, for example multiply by the rate, then add the fixed amount.',
      'Backwards: undo the steps in reverse order: take off the fixed amount, then divide by the rate.',
      'To find the rule from two cases, divide the difference in totals by the difference in inputs to get the rate, then work out the fixed part.',
      'Change units before you start (hours and minutes into minutes) and back again at the end.',
      'For a budget or “cheaper than” question, round to a whole number that fits, and check it with the rule.',
    ],
    watch: 'With a budget, round down; for the least number that is cheaper, round up.',
  },
  'alg-formulae': {
    steps: [
      'Write the formula and substitute the values you know, using brackets for negative numbers.',
      'Simplify, then solve for the letter you want, undoing the operations in reverse order.',
      'To make a letter the subject, do the same steps with letters. If it appears twice, collect its terms on one side and factorise.',
      'If the unknown is squared, take the square root at the end. If you get a quadratic, rearrange to $= 0$ and use the formula.',
      'Round only at the end, and choose the answer that makes sense in context.',
    ],
    watch: 'Follow the order of operations: work out powers before you multiply, and multiply before you add.',
  },
  'alg-functions-algebra': {
    steps: [
      '$fg(x)$ means do $g$ first: replace every $x$ in $f$ with the whole of $g(x)$, in brackets.',
      'Expand and simplify. $fg(x)$ and $gf(x)$ are usually different.',
      'For $f^{-1}(x)$, write $y = f(x)$, make $x$ the subject, then swap $y$ for $x$.',
      'To solve an equation between two functions, write each side as an expression, set them equal and solve. It may be a quadratic.',
    ],
    watch: 'Order matters: in $fg(x)$ the function next to $x$, $g$, is used first.',
  },
  'alg-functions': {
    steps: [
      'To find $f(a)$, replace every $x$ with $a$, using brackets for negative numbers.',
      'To solve $f(x) = k$, set the expression equal to $k$ and solve.',
      'For $fg(a)$, work out $g(a)$ first, then put that number into $f$.',
      'For $f^{-1}(x)$, write $y = f(x)$, make $x$ the subject, then swap $y$ for $x$.',
      'If a square appears, square root both sides and keep both the positive and the negative root.',
    ],
    watch: '$fg$ means $g$ first, then $f$.',
  },
  'alg-graph-transformations': {
    steps: [
      '$y = f(x) + a$ moves the graph up by $a$: only the $y$-coordinate changes.',
      '$y = f(x - a)$ moves the graph right by $a$, and $y = f(x + a)$ moves it left: only the $x$-coordinate changes.',
      '$y = -f(x)$ reflects in the $x$-axis (change the sign of $y$). $y = f(-x)$ reflects in the $y$-axis (change the sign of $x$).',
      'For more than one transformation, apply them to the point one at a time.',
      'To translate a curve by $\\begin{pmatrix} h \\\\ k \\end{pmatrix}$, replace $x$ with $(x - h)$, add $k$, then expand and simplify.',
    ],
    watch: 'Changes inside the bracket go the opposite way: $f(x + 3)$ moves the graph left, not right.',
  },
  'alg-inequality-number-line': {
    steps: [
      'An open circle means the end is not included ($<$ or $>$). A filled circle means it is ($\\leqslant$ or $\\geqslant$).',
      'An arrow to the right means greater than, to the left means less than. A line between two circles is a double inequality.',
      'Solve an inequality like an equation, but turn the sign round if you multiply or divide by a negative number.',
      'To list integers, include an end only if it is filled (or has an equals sign). With two conditions, use only the overlap.',
      'For an unknown constant, the end of the number line is the boundary value: substitute it and solve.',
    ],
    watch: 'Dividing by a negative number turns the inequality sign round.',
  },
  'alg-quadratic-inequalities': {
    steps: [
      'Rearrange so one side is 0, with a positive $x^2$ term.',
      'Solve the quadratic equal to 0 to find the critical values.',
      'Sketch the U-shaped curve crossing the $x$-axis at the critical values.',
      'For $< 0$ the answer lies between them: $a < x < b$. For $> 0$ it lies outside: $x < a$ or $x > b$.',
      'If there is a linear inequality as well, solve it and take the overlap on a number line.',
    ],
    watch: 'For “greater than 0”, write two separate inequalities, not one double inequality.',
  },
  'alg-inequality-regions': {
    steps: [
      'Each inequality is one side of a straight line. A horizontal line is $y = k$ and a vertical line is $x = k$.',
      'Find each sloping line from its gradient and where it crosses the $y$-axis.',
      'Test a point inside the region in each inequality to choose the direction of the sign.',
      'Use $\\leqslant$ or $\\geqslant$ when the edge is included, and $<$ or $>$ when it is not.',
      'To count points with integer coordinates, list them row by row, checking the ones on the edges.',
    ],
    watch: 'A point on a line satisfies $\\leqslant$ or $\\geqslant$, but not $<$ or $>$.',
  },
  'alg-inequalities': {
    steps: [
      'Solve like an equation: collect the $x$ terms on one side and the numbers on the other.',
      'If there is a fraction, multiply every term by the denominator first.',
      'If you multiply or divide by a negative number, turn the inequality sign round.',
      'For a double inequality, do the same thing to all three parts.',
      'To list integers, check each end: $<$ leaves it out, $\\leqslant$ includes it. With two inequalities, keep only values that fit both.',
      'For a quadratic inequality, solve it equal to 0, then sketch to see whether you want values between or outside the roots.',
    ],
    watch: 'Dividing by a negative number turns the inequality sign round.',
  },
  'alg-quadratic-area': {
    steps: [
      'Form an equation from the shape: the area of a rectangle is length × width, and a right-angled triangle uses Pythagoras.',
      'Expand the brackets and collect everything on one side to get a quadratic equal to 0.',
      'Solve by factorising, or with the quadratic formula if it does not factorise.',
      'Reject any value of $x$ that makes a length negative.',
      'Substitute $x$ back to find the lengths, then work out what is asked, such as a perimeter or area.',
    ],
    watch: '$(x + a)^2$ expands to three terms: $x^2 + 2ax + a^2$.',
  },
  'alg-quadratic-formula': {
    steps: [
      'A border of width $x$ all the way round adds $2x$ to the length and $2x$ to the width.',
      'Form the equation: outer area − inner area = border area. For a height formula, set $h$ equal to the height given.',
      'Expand, collect everything on one side and simplify to $ax^2 + bx + c = 0$.',
      'Solve with $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$, or complete the square for an exact surd answer.',
      'Reject a negative width. For the time spent above a height, find both times and subtract. Round only at the end.',
    ],
    watch: 'The whole of the top of the formula is divided by $2a$, not just the square root.',
  },
  'alg-quadratic-graphs': {
    steps: [
      'The curve crosses the $y$-axis where $x = 0$. The solutions of “curve $= 0$” are where it crosses the $x$-axis.',
      'The turning point is the lowest point of the curve, on the line of symmetry halfway between the roots.',
      'To solve “curve $= k$”, draw the line $y = k$ and read the $x$-values where it crosses the curve.',
      'For a different equation, rearrange so one side is exactly the equation of the curve: the other side is the line to draw.',
      'To find the equation from roots $r$ and $s$, write $y = (x - r)(x - s)$ and expand.',
    ],
    watch: 'A root at $x = r$ gives the factor $(x - r)$, not $(x + r)$.',
  },
  'alg-geometric-sequences': {
    steps: [
      'In a geometric sequence each term is multiplied by the common ratio: divide a term by the one before to find it.',
      'Multiply by the ratio to go forwards; divide by it to go backwards.',
      'Terms two places apart differ by a factor of $r^2$, so $r^2$ = 4th term ÷ 2nd term, for example.',
      'In a Fibonacci-type sequence each term is the sum of the two before it. Collect like terms as you go.',
      'If the terms involve letters, form equations (equal ratios, or simultaneous equations) and solve them.',
    ],
    watch: 'A geometric sequence multiplies by the ratio each time; it does not add it.',
  },
  'alg-iteration': {
    steps: [
      'Use the formula one step at a time: put $P_n$ into the right-hand side to get $P_{n+1}$.',
      'Keep the full value in your calculator at each step (the ANS key helps) and round only at the end.',
      'For “how many steps until…”, keep going until the value first passes the target, then count the steps.',
      'To find an unknown constant, substitute two consecutive values into the formula and solve.',
      'For the value it settles at, set $P_{n+1} = P_n = L$ and solve for $L$.',
    ],
    watch: 'Don’t multiply the growth factor by the number of years: apply it once for each year.',
  },
  'alg-quadratic-sequences': {
    steps: [
      'Find the first differences, then the second differences, which should be the same each time.',
      'Half the second difference is the number in front of $n^2$.',
      'Subtract that $n^2$ part from each term. What is left is a linear sequence: find its $n$th term and add it on.',
      'To test a number, find the terms either side of it or solve: $n$ must be a whole number.',
      'To find unknown coefficients, substitute the term numbers you know and solve the simultaneous equations.',
    ],
    watch: 'The number in front of $n^2$ is half the second difference, not the second difference itself.',
  },
  'alg-nonlinear-simultaneous': {
    steps: [
      'Make $y$ (or $x$) the subject of the linear equation if it isn’t already.',
      'Substitute it into the other equation, keeping the bracket.',
      'Expand, collect everything on one side and solve the quadratic.',
      'Put each $x$ back into the linear equation to find its $y$, and pair the answers up.',
      'For the distance between the two points, use Pythagoras on the differences in $x$ and $y$, then simplify the surd.',
    ],
    watch: '$(mx + c)^2$ expands to three terms, not two.',
  },
  'alg-straight-line': {
    steps: [
      'In $y = mx + c$, $m$ is the gradient and $c$ is where the line crosses the $y$-axis. Rearrange into this form first.',
      'Gradient = change in $y$ ÷ change in $x$ between two points.',
      'Parallel lines have the same gradient. Perpendicular gradients multiply to $-1$: flip the gradient and change its sign.',
      'Substitute a point on the line into $y = mx + c$ to find $c$. For a midpoint, average the coordinates.',
      'To check whether a point is on a line, put its $x$ into the equation and see whether you get its $y$.',
    ],
    watch: 'Subtract the coordinates in the same order on the top and the bottom of the gradient.',
  },
  'alg-perpendicular-lines': {
    steps: [
      'Rearrange each equation into $y = mx + c$: the gradient is the number in front of $x$.',
      'Parallel lines have equal gradients. For a perpendicular line, flip the gradient and change its sign, so the two multiply to $-1$.',
      'Use the new gradient and a point on the line to find $c$.',
      'To find where a line crosses an axis, set $x = 0$ for the $y$-axis or $y = 0$ for the $x$-axis.',
      'In a shape, check which point the new line goes through, for example the corner where the right angle is.',
    ],
    watch: 'In $ax + by = c$ the gradient is not $a$: make $y$ the subject first.',
  },
  'alg-velocity-time': {
    steps: [
      'Acceleration is the gradient: change in speed ÷ time taken.',
      'A deceleration is the gradient of a downward slope, given as a positive number.',
      'Distance travelled is the area under the graph: split it into triangles, rectangles and trapeziums.',
      'To work backwards, write the area using the unknown, set it equal to the distance and solve.',
      'Average speed = total distance ÷ total time.',
    ],
    watch: 'The sloping parts are triangles or trapeziums, not rectangles.',
  },
  'alg-curve-gradient-area': {
    steps: [
      'The rate of change at one moment is the gradient of the tangent there.',
      'Read two points on the tangent, far apart, and divide the change up by the change across.',
      'An average rate of change is the gradient of the straight line joining two points on the curve.',
      'For an area, split it into strips of equal width. Each strip is a trapezium: $\\frac{1}{2} \\times$ width $\\times$ (sum of the parallel sides).',
      'If the curve bends below the tops of the strips, the estimate is too big. If it bends above them, it is too small.',
    ],
    watch: 'Give units: the vertical units per unit of time for a rate, and their product for an area.',
  },
  'alg-graph-shapes': {
    steps: [
      'A cubic $y = x^3 + c$ has an S-shape. With $-x^3$ it falls from left to right.',
      'A reciprocal $y = \\frac{k}{x}$ has two separate branches and never meets either axis.',
      'An exponential $y = ab^x$ crosses the $y$-axis at $(0, a)$ and never meets the $x$-axis.',
      'Substitute a known point into the equation to find an unknown number.',
      'For $y = ab^x$, divide two values: the $a$s cancel, leaving a power of $b$.',
    ],
    watch: 'Plot points with a smooth curve, not straight lines between them.',
  },
  'alg-circles-lines': {
    steps: [
      'The circle $x^2 + y^2 = r^2$ has its centre at $(0, 0)$ and radius $r$.',
      'The tangent is perpendicular to the radius: find the gradient from the centre to the point, then flip it and change its sign.',
      'Use that gradient and the point to find the equation of the tangent, then rearrange into the form asked for.',
      'To find where a line meets a circle, substitute the line into the circle, expand and solve the quadratic.',
      'Put each $x$ back into the line to find its $y$.',
    ],
    watch: 'Give the equation in the form asked, such as $ax + by + c = 0$ with whole numbers.',
  },
  'alg-travel-graph': {
    steps: [
      'Check the scale on each axis: work out what one small square stands for.',
      'A horizontal line means stopped. A steeper line means faster.',
      'Speed = distance ÷ time. For km/h, change the minutes into hours first.',
      'Where two lines cross, the two people are in the same place at the same time.',
      'Average speed = total distance ÷ total time, including stops. On a curve, estimate a speed from the gradient of a tangent.',
    ],
    watch: '20 minutes is $\\frac{1}{3}$ of an hour, not $0.2$ hours.',
  },

  // ── Geometry & Measures ──────────────────────────────────────────────
  'geom-parallel-angles': {
    steps: [
      'Mark every angle you know on the diagram, and look for the shapes between the parallel lines: Z (alternate), F (corresponding) and C (co-interior).',
      'Alternate angles are equal, corresponding angles are equal, and co-interior angles add up to $180°$.',
      'Use angles on a straight line ($180°$) and angles in a triangle ($180°$) to fill in the rest. Base angles of an isosceles triangle are equal.',
      'If the angles are written with $x$, form an equation from an angle fact and solve it.',
      'Give a reason for each step, using the proper wording.',
    ],
    watch: 'Write the full reason, such as “alternate angles are equal”, not just “Z angles”.',
  },
  'geom-polygon-algebra': {
    steps: [
      'Find the angle sum: $(n - 2) \\times 180°$ for a polygon with $n$ sides, so $360°$ for a quadrilateral and $540°$ for a pentagon.',
      'Add all the angles, collecting the $x$ terms and the numbers.',
      'Set the total equal to the angle sum and solve for $x$.',
      'Substitute $x$ back to find each angle, then answer the question, such as the largest angle.',
      'If there is an $x^2$ term, rearrange to $= 0$ and reject a value that makes an angle negative. With two letters, use the extra fact to make a second equation.',
    ],
    watch: 'Finding $x$ is not the end if the question asks for an angle: substitute back.',
  },
  'geom-paint-floor': {
    steps: [
      'Split the floor into rectangles and triangles, and find any missing lengths from the ones given (or with Pythagoras).',
      'Work out each area and add them: rectangle = length × width, triangle = $\\frac{1}{2}$ × base × height.',
      'Multiply by the number of coats, if there is more than one.',
      'Divide the area by the area one tin covers, and round up to a whole number of tins.',
      'Work out the cost and compare it with the budget, or with the other sizes or packs, then state your conclusion.',
    ],
    watch: 'Always round the number of tins up, however small the decimal part is.',
  },
  'geom-isosceles-area': {
    steps: [
      'Draw the height from the top to the middle of the base. It splits the triangle into two identical right-angled triangles.',
      'Each half has half the base, the height, and a sloping side as its hypotenuse.',
      'Use Pythagoras: sloping side² = half the base² + height². Subtract squares to find a shorter side.',
      'Area = $\\frac{1}{2}$ × base × height. Perimeter = base + the two sloping sides.',
      'If you are given the perimeter or the area, work backwards to the missing length first. Simplify surds, or round only at the end.',
    ],
    watch: 'Use half the base in Pythagoras, not the whole base.',
  },
  'geom-semicircle-shapes': {
    steps: [
      'Find the diameter of each semicircle from the shape, such as the side of the square, then halve it for the radius.',
      'Area of a semicircle = $\\frac{1}{2}\\pi r^2$. Add the semicircles to, or take them away from, the area of the square or rectangle.',
      'For the perimeter, add the curved edges (half of $\\pi d$ each) and any straight edges still on the outside.',
      'To work backwards, write the area or perimeter you are given in terms of the unknown length and solve.',
      'Leave answers in terms of $\\pi$ if asked. Otherwise round at the end.',
    ],
    watch: 'Use the radius in $\\pi r^2$: half the diameter.',
  },
  'geom-circle-theorems': {
    steps: [
      'Mark what you know: diameters, the centre, tangents, and equal radii (which make isosceles triangles).',
      'The angle in a semicircle is $90°$. Opposite angles of a cyclic quadrilateral add up to $180°$.',
      'The angle at the centre is twice the angle at the circumference. Angles in the same segment are equal.',
      'A tangent meets a radius at $90°$. The angle between a tangent and a chord equals the angle in the alternate segment.',
      'Finish with angles in a triangle or on a straight line, and give a reason for each step.',
    ],
    watch: 'Write each circle theorem in full as your reason; “cyclic quadrilateral” on its own is not enough.',
  },
  'geom-unit-conversion': {
    steps: [
      'Lengths: 1 m = 100 cm and 1 cm = 10 mm.',
      'For areas, square the length factor: 1 m² = 10 000 cm². For volumes, cube it: 1 m³ = 1 000 000 cm³.',
      'For capacity, 1 litre = 1000 cm³.',
      'Change every length to the same unit before you multiply.',
      'Then use the rate given (grams per m², litres per minute), rounding boxes up and turning time into hours and minutes.',
    ],
    watch: '1 m² is 10 000 cm², not 100 cm².',
  },
  'geom-scales': {
    steps: [
      'A scale of 1 : $n$ means 1 unit on the map stands for $n$ of the same unit in real life.',
      'Real length = map length × $n$. Map length = real length ÷ $n$.',
      'Change units at the end: 100 cm = 1 m, 100 000 cm = 1 km, and 1 hectare = 10 000 m².',
      'For areas, multiply by $n^2$. For the volume of a model, multiply by $n^3$.',
      'To find a scale, divide a real length by the matching map length in the same units. For areas, square root the area ratio first.',
    ],
    watch: 'Areas scale by $n^2$, not by $n$.',
  },
  'geom-transformations': {
    steps: [
      'Translation: every point moves the same way. Give the column vector: across first (right is +), then up (up is +).',
      'Reflection: give the equation of the mirror line, halfway between matching points.',
      'Rotation: give the angle, the direction (not needed for $180°$) and the centre. Tracing paper helps you find the centre.',
      'Enlargement: give the scale factor (new length ÷ old length) and the centre, where lines through matching corners meet. It can be negative or a fraction.',
      'For two transformations in a row, draw each image in turn, then describe the single transformation from the first shape to the last.',
      'To undo a transformation, reverse it: rotate back the other way, or enlarge by $\\frac{1}{k}$ about the same centre.',
    ],
    watch: 'Use one transformation only, with every detail: a rotation needs its angle, direction and centre.',
  },
  'geom-pythagoras-3d': {
    steps: [
      'Find a right-angled triangle that contains the length or angle you want, and sketch it flat.',
      'You usually need the diagonal across the base first: $\\sqrt{l^2 + w^2}$.',
      'Use that diagonal and the height in a second right-angled triangle. The diagonal through the inside is $\\sqrt{l^2 + w^2 + h^2}$.',
      'For the angle between a line and the base, use tan: the height ÷ the length of the line’s shadow on the base.',
      'Keep full accuracy in your calculator and round at the end.',
    ],
    watch: 'For the angle with the base, the adjacent side is the base diagonal, not one edge.',
  },
  'geom-bearings': {
    steps: [
      'Bearings are measured clockwise from north and written with three figures.',
      'The bearing back the other way differs by $180°$: add $180°$ if it is less than $180°$, otherwise take $180°$ away.',
      'North lines are parallel, so use co-interior angles, alternate angles and angles at a point to find the angles between paths.',
      'For distances east and north, draw a right-angled triangle with the north–south line: the side next to the angle uses cos, the side opposite uses sin.',
      'Use Pythagoras for a straight-line distance and tan for an angle, then turn that angle into a bearing.',
    ],
    watch: 'Measure each bearing from the north line at the point you are travelling from.',
  },
  'geom-sine-rule': {
    steps: [
      'Label the sides $a$, $b$, $c$ and the angle opposite each side $A$, $B$, $C$.',
      'For a missing side, use $\\frac{a}{\\sin A} = \\frac{b}{\\sin B}$ with a side and angle pair you know fully.',
      'For a missing angle, turn it over: $\\frac{\\sin A}{a} = \\frac{\\sin B}{b}$, then use $\\sin^{-1}$.',
      'For the area, use $\\frac{1}{2}ab\\sin C$ with two sides and the angle between them. Find a missing side or angle first if you need to.',
      'Keep full accuracy between steps and round at the end.',
    ],
    watch: 'Check your calculator is in degrees, not radians.',
  },
  'geom-vectors': {
    steps: [
      'With column vectors, multiply each number by the scalar, then add or subtract top with top and bottom with bottom.',
      'To get from one point to another, follow a route along vectors you know. Going backwards along a vector changes its sign.',
      'Use the ratios: if $AN : NB = 3 : 2$, then $\\overrightarrow{AN} = \\frac{3}{5}\\overrightarrow{AB}$.',
      'Simplify by collecting the $\\mathbf{a}$ terms and the $\\mathbf{b}$ terms.',
      'To show three points lie on a straight line, show one vector is a multiple of the other and that they share a point.',
    ],
    watch: 'With $\\overrightarrow{OA} = \\mathbf{a}$ and $\\overrightarrow{OB} = \\mathbf{b}$, $\\overrightarrow{AB} = \\mathbf{b} - \\mathbf{a}$, not $\\mathbf{a} - \\mathbf{b}$.',
  },
  'geom-surface-area': {
    steps: [
      'Surface area is the total area of all the faces of the solid.',
      'A cuboid has three pairs of matching rectangles: $2(lw + lh + wh)$.',
      'A closed cylinder has two circles, $2\\pi r^2$, and a curved surface, $2\\pi rh$. Include only the parts the question asks for.',
      'The curved surface of a hemisphere is half of $4\\pi r^2$.',
      'To work backwards, set the formula equal to the area given and solve. For paint, divide by the area one tin covers and round up.',
    ],
    watch: 'Surface area is an area in square units; don’t work out the volume by mistake.',
  },
  'geom-volume': {
    steps: [
      'Volume of a cuboid = length × width × height. Volume of a cylinder = $\\pi r^2 h$.',
      'Use the formulas given for a sphere, $\\frac{4}{3}\\pi r^3$, and a cone, $\\frac{1}{3}\\pi r^2 h$.',
      'Change units where needed: 1 litre = 1000 cm³.',
      'When liquid is poured into another container, the volume stays the same: depth = volume ÷ base area.',
      'For “how many”, divide the total volume by one item’s volume and round down. For a time, divide the volume by the rate.',
    ],
    watch: '2.5 minutes is 2 minutes 30 seconds, not 2 minutes 50 seconds.',
  },
  'geom-pressure-density': {
    steps: [
      'Pressure = force ÷ area and density = mass ÷ volume. Rearrange as needed: force = pressure × area, area = force ÷ pressure.',
      'Find the area of the face touching the floor first (length × width). The smallest face gives the greatest pressure.',
      'For a solid made of two parts, find the mass or volume of each part from what you know about it.',
      'The density of the whole thing is total mass ÷ total volume.',
      'Check the units match (newtons and m², grams and cm³) and that the answer is sensible.',
    ],
    watch: 'Don’t average the two densities: use total mass ÷ total volume.',
  },
  'alg-pattern-sequences': {
    steps: [
      'Count the sticks, tiles or dots in each pattern and write the numbers as a sequence.',
      'Find how many are added each time: that is the number in front of $n$.',
      'The $n$th term is (difference)$n$ + (the term before Pattern 1). Check it with Pattern 1.',
      'To test a number, set the $n$th term equal to it and solve: $n$ must be a positive whole number.',
      'For shaded and white tiles, find a rule for each colour. If a rule has $n^2$, form a quadratic, rearrange to $= 0$ and factorise.',
      'With a limited number of tiles, find the largest pattern each colour allows, and take the smaller.',
    ],
    watch: 'Pattern $k$ is not $k$ copies of Pattern 1: some pieces are shared as the pattern grows.',
  },
  'geom-pyramids-cones-frustums': {
    steps: [
      'Volume of a prism = area of the cross-section × length. A trapezium has area $\\frac{1}{2}(a + b)h$; a triangle has area $\\frac{1}{2}bh$.',
      'Volume of a pyramid = $\\frac{1}{3}$ × base area × height. Volume of a cone = $\\frac{1}{3}\\pi r^2 h$.',
      'A frustum is a large cone (or pyramid) with a small one cut off the top: find the full height with similar triangles, then subtract the two volumes.',
      'Put all lengths in the same units first. 1 litre = 1000 cm³ and 1 m³ = 1 000 000 cm³.',
      'For “how many”, divide the volumes: round down for whole items made, round up for bags needed. Then work out any cost.',
    ],
    watch: 'Pyramids and cones have the $\\frac{1}{3}$; prisms and cylinders do not.',
  },

  'geom-plans-elevations': {
    steps: [
      'The plan is the view from above; the front and side elevations are the views from the front and from the side.',
      'From the front, each column shows as tall as its tallest stack. From the side, each row shows as tall as its tallest stack.',
      'For a prism, the elevation that shows the cross-section gives its area; the other views give the length. Volume = area of cross-section × length.',
      'From views alone, the most cubes: make each stack as tall as both views allow. The fewest: one cube on every square, then only the tall stacks each view needs.',
      'Surface area of a cube solid: count every face on the outside, including the base and faces hidden from the three views.',
    ],
    watch: 'A tall stack hides the stacks behind it, so an elevation does not show every cube.',
  },

  'geom-loci': {
    steps: [
      'Points a fixed distance from a point lie on a circle. Points a fixed distance from a line segment lie on a stadium shape: two straight sides and two semicircles.',
      'Points the same distance from two points lie on the perpendicular bisector of the line joining them.',
      'Points the same distance from two lines lie on the bisector of the angle between them.',
      '“Within” means inside the circle or shape; “at least” means outside it. Shade the region that fits every condition.',
      'For lengths and areas, use the shape of the locus: circle, quarter circle, rectangle and semicircles, or Pythagoras across a circle.',
    ],
    watch: 'Around the ends of a line segment the locus is curved, not square: distance is measured to the nearest point.',
  },

  'geom-congruence': {
    steps: [
      'Two triangles are congruent if they match by SSS, SAS (the angle between the two sides), ASA (or AAS, the same side), or RHS for right-angled triangles.',
      'Match the vertices in order: equal sides sit opposite equal angles.',
      'In a proof, give a reason for every fact: a shared side, given equal sides, vertically opposite angles, or angles in a square.',
      'Finish with the condition: “so the triangles are congruent (SAS)”. Then corresponding sides and angles are equal.',
    ],
    watch: 'AAA and SSA do not prove two triangles congruent.',
  },

  'geom-enlargement': {
    steps: [
      'Draw (or count) from the centre of enlargement to each corner, multiply by the scale factor, and plot the new corner.',
      'A scale factor between 0 and 1 makes the shape smaller, on the same side of the centre.',
      'A negative scale factor puts the image on the other side of the centre, upside down.',
      'To find the centre, join each corner to its image and extend the lines: they meet at the centre.',
      'Lengths multiply by the scale factor $k$, so perimeters too; areas multiply by $k^2$.',
    ],
    watch: 'For a negative scale factor, the lengths still multiply by the size of $k$: lengths cannot be negative.',
  },

  'geom-similar-solids': {
    steps: [
      'Find the length scale factor $k$ from two matching lengths.',
      'Areas multiply by $k^2$; volumes, capacities and masses (same material) multiply by $k^3$.',
      'Going back from volumes: divide to get the volume factor, then take the cube root to get $k$.',
      'Going from volumes to areas: cube root to get $k$, then square it.',
      'For water in a cone or a container of the same shape, the water is a similar shape: use the depth as the length.',
    ],
    watch: 'Do not use the length factor for an area or a volume.',
  },

  // ── Number ───────────────────────────────────────────────────────────
  'num-error-intervals': {
    steps: [
      'For a value rounded to some unit, the bounds are half of that unit below and above it.',
      'Write the error interval as lower bound $\\leqslant x <$ upper bound: the lower bound is included, the upper bound is not.',
      'For truncation, the interval starts at the truncated value and goes up one whole unit: $t \\leqslant x < t$ + one unit.',
      'For a count of whole things, the greatest possible value is one less than the upper bound.',
      'For a calculation, choose the bound of each value that makes the answer as large (or as small) as it can be. With two roundings, use the overlap.',
    ],
    watch: 'The upper bound itself would round up, so use $<$ at the top, not $\\leqslant$.',
  },
  'num-estimation': {
    steps: [
      'Round every number to 1 significant figure.',
      'Work out the calculation with the rounded numbers, one step at a time.',
      'If the numbers you multiply are all rounded up (and any number you divide by is rounded down), it is an overestimate; the opposite gives an underestimate.',
      'Say which way each number was rounded as your reason.',
      'For a decision, compare the estimate with the amount given and state a clear answer with the figures.',
    ],
    watch: 'Round to 1 significant figure: 0.48 becomes 0.5 and 387 becomes 400.',
  },
  'num-percentage-of-percentage': {
    steps: [
      'To compare scores out of different totals, change each to a percentage: score ÷ total × 100.',
      'For a percentage of a percentage, multiply the decimals: 40% of 35% is $0.4 \\times 0.35 = 0.14$, which is 14%.',
      'To work back from a number to the whole group, divide by the percentage as a decimal. Do this once for each stage.',
      'When two groups are different sizes, find the actual number in each, add them, then divide by the total.',
      'For an unknown split, call one group $x\\%$ and the other $(100 - x)\\%$, and form an equation.',
    ],
    watch: 'You can’t average two percentages from groups of different sizes.',
  },
  'num-compare-cartons': {
    steps: [
      'Find the amount of juice in each carton: a percentage of the total, the total minus the water, or a share of a ratio.',
      'For a fraction or a ratio, find one part first, then scale up.',
      'To compare amounts, take the smaller from the larger. To compare proportions, change each to a percentage of its own carton.',
      'When cartons are mixed, add the juice and add the totals, then find the percentage.',
      'When water is added, the juice stays the same but is now a new percentage of the total: find 100%, then subtract the starting volume.',
    ],
    watch: 'More juice does not mean a bigger proportion of juice: compare percentages.',
  },
  'num-fraction-left': {
    steps: [
      'To find a fraction of an amount, divide by the denominator and multiply by the numerator.',
      'Check what each fraction is of: the starting amount, or what was left after the last gift.',
      'Take away everything given away, including any fixed amounts.',
      'The fraction left is the amount left over the starting amount, in its simplest form.',
      'To work backwards, undo the steps in reverse: add back fixed amounts, then divide by the fraction that was kept.',
    ],
    watch: 'A fraction “of what is left” is not a fraction of the starting amount.',
  },
  'num-recurring-decimals': {
    steps: [
      'Let $x$ equal the recurring decimal, and write out a few repeats of the digits.',
      'Multiply by 10, 100 or 1000 so the recurring digits line up: use as many zeros as there are digits in the repeating block.',
      'If a digit comes before the repeating part, multiply again so that two of your numbers have exactly the same digits after the point.',
      'Subtract so the recurring parts cancel, then solve for $x$.',
      'Simplify the fraction. To add recurring decimals, change each one to a fraction first.',
    ],
    watch: 'For a proof, show the subtraction clearly and end with the fraction given in the question.',
  },
  'num-ticket-price': {
    steps: [
      'Find how many of each kind of ticket were sold, using the fraction or ratio given.',
      'Work out the money from the tickets whose price you know, and take it away from the total takings.',
      'Divide what is left by the number of the other tickets to find their price.',
      'If one price is a fixed amount (or a percentage) cheaper, use a letter for the other price, form an equation and solve.',
      'With two unknown prices, write an equation for each group of tickets and solve them simultaneously.',
      'Check: number × price for each kind of ticket should add up to the total takings.',
    ],
    watch: 'A fraction of the tickets is not the same fraction of the money.',
  },
  'num-index-equations': {
    steps: [
      'Use the index laws: $a^m \\times a^n = a^{m+n}$, $a^m \\div a^n = a^{m-n}$ and $(a^m)^n = a^{mn}$.',
      'Write every number as a power of the same base, for example $8 = 2^3$ and $27 = 3^3$.',
      'Simplify each side to a single power of that base.',
      'When the bases are the same, set the powers equal and solve. Two equations like this can be solved simultaneously.',
      'Remember $a^{-n} = \\frac{1}{a^n}$ and $a^{\\frac{1}{n}} = \\sqrt[n]{a}$.',
    ],
    watch: '$(2^3)^{x+1} = 2^{3(x+1)}$: multiply the whole power by 3, using a bracket.',
  },
  'num-surds': {
    steps: [
      'Simplify a surd by taking out the largest square factor: $\\sqrt{ab} = \\sqrt{a} \\times \\sqrt{b}$.',
      '$\\sqrt{a} \\times \\sqrt{a} = a$. Expand brackets with surds just like ordinary brackets.',
      '$(a + \\sqrt{b})(a - \\sqrt{b}) = a^2 - b$: the surd terms cancel.',
      'To rationalise $\\frac{k}{\\sqrt{b}}$, multiply the top and the bottom by $\\sqrt{b}$.',
      'In Pythagoras, square surds carefully: $(k\\sqrt{m})^2 = k^2 m$.',
    ],
    watch: '$\\sqrt{a} + \\sqrt{b}$ is not the same as $\\sqrt{a + b}$.',
  },
  'num-index-evaluate': {
    steps: [
      'A negative power means "1 over": $a^{-n} = \\frac{1}{a^n}$. For a fraction, turn it upside down.',
      'The bottom of a fractional power is a root: $a^{\\frac{1}{n}} = \\sqrt[n]{a}$.',
      'For $a^{\\frac{m}{n}}$, take the root first, then raise to the power $m$. The numbers stay small.',
      'Write a decimal as a fraction before taking a root.',
      'To compare or order powers, work each one out exactly, then compare the values.',
    ],
    watch: 'A negative power does not make the answer negative: $2^{-3} = \\frac{1}{8}$, not $-8$.',
  },
  'num-rationalise': {
    steps: [
      'Simplify any surd first: take out the largest square factor.',
      'For $\\frac{a}{\\sqrt{b}}$, multiply the top and the bottom by $\\sqrt{b}$.',
      'For $\\frac{a}{b + \\sqrt{c}}$, multiply the top and the bottom by $b - \\sqrt{c}$, and the other way round.',
      'The bottom becomes $b^2 - c$, a whole number. Expand the top, then divide every term by it.',
      'For a length or a width from an area, divide, then rationalise the answer.',
    ],
    watch: 'Multiply the whole of the top by the conjugate, not just one term.',
  },
  'num-counting': {
    steps: [
      'Product rule: if there are $a$ ways to make one choice and $b$ ways to make another, there are $a \\times b$ ways to make both.',
      'For codes, work out the number of choices for each position in turn, starting with any position that has a restriction.',
      'If digits can’t be repeated, each later position has one fewer choice.',
      'When there are separate cases (a starter or a dessert), count each case and add.',
      'If each of $n$ teams plays every other team twice, there are $n(n - 1)$ matches; once each, there are half as many.',
    ],
    watch: 'Multiply for “and”; add for separate “or” cases.',
  },
  'num-digit-cards': {
    steps: [
      'Work systematically: fix the first digit, then list every order of the others, so nothing is missed or repeated.',
      'Each card is used only once, so each later place has one fewer card to choose from.',
      'Deal with the restricted places first: the last digit for odd or even, the first digit for “more than” or “not 0”.',
      'Multiply the choices for each place, or count separate cases and add them.',
      'If two cards show the same digit, swapping them makes the same number: count it once.',
    ],
    watch: 'A number can’t start with 0, so a 0 card can’t go first.',
  },
  'num-listing-totals': {
    steps: [
      'Work systematically: start with the smallest possible number of one item and go up one at a time.',
      'For each choice, work out what is left and see whether the other item makes it up exactly.',
      'Write each combination clearly and check it gives the exact total.',
      'Then apply any extra condition, such as more of one item or an area above a value, and count.',
      'Count each different amount or shape once, even if it can be made in more than one way.',
    ],
    watch: 'A 2 by 3 rectangle is the same as a 3 by 2 rectangle, and the same amount made two ways counts once.',
  },
  'num-as-many-as-possible': {
    steps: [
      'Put everything in the same units first, such as kg into g or m into cm.',
      'Divide to see how many fit, and find the remainder.',
      'Round down if only whole, full items count (tins, items bought, tiles). Round up if everything must fit (minibuses, boxes).',
      'Answer what is asked: the number, the amount left over, the money left or the empty spaces.',
      'For boxes in a container, count how many fit along each edge (rounding down), multiply, then try turning the boxes.',
      'With packs and single items, compare the cost per item. When a pack is cheaper per item, buy as many packs as you can, then spend what is left on singles.',
    ],
    watch: 'Dividing the volumes can give too many boxes: count along each edge instead.',
  },
  'num-packs-cost': {
    steps: [
      'Divide the number needed by the number in a pack.',
      'If you need at least that many, round up to a whole number of packs.',
      'Multiply the number of packs by the price of a pack, then apply any offer or discount.',
      'To compare packs, work out the cost of one item in each.',
      'With two pack sizes, list the combinations that give enough (or exactly the number needed) and compare their costs.',
    ],
    watch: 'Round the number of packs up: you can’t buy part of a pack.',
  },
  'num-profit': {
    steps: [
      'Profit = selling price − cost price. A negative answer is a loss.',
      'Percentage profit = profit ÷ cost price × 100.',
      'For a profit of $r\\%$, multiply the cost by $1 + \\frac{r}{100}$ to get the takings needed, then share it between the items sold.',
      'To find the cost from the selling price, divide by the multiplier.',
      'With several items or changes, work with total cost and total takings. For one change after another, multiply the multipliers.',
      'Round a selling price up to the next penny so the profit is at least the target.',
    ],
    watch: 'Percentage profit is always worked out on the cost price, not the selling price.',
  },
  'num-time-intervals': {
    steps: [
      'Count on from the start time to the next whole hour, then on to the end time, and add the hours and minutes.',
      'There are 60 minutes in an hour, not 100.',
      'To find a finishing time, add the hours and the minutes separately, then change every 60 minutes into an hour.',
      'Change times into one unit (all minutes or all seconds) before you multiply or divide.',
      'Change decimal hours into minutes by multiplying the decimal part by 60. For time zones, find the time where you start, then adjust.',
    ],
    watch: '1.5 hours is 1 hour 30 minutes, not 1 hour 50 minutes.',
  },
  'num-standard-form': {
    steps: [
      'A number in standard form is $a \\times 10^n$, where $1 \\leqslant a < 10$ and $n$ is a whole number.',
      'To multiply, multiply the front numbers and add the powers. To divide, divide them and subtract the powers.',
      'Adjust the answer so the front number is between 1 and 10, changing the power to match.',
      'To add, subtract or compare, write the numbers with the same power of 10, or as ordinary numbers, first.',
      'In context, write the calculation in words first, such as total = amount each second × number of seconds.',
    ],
    watch: '$25 \\times 10^4$ is not in standard form: it is $2.5 \\times 10^5$.',
  },

  // ── Probability ──────────────────────────────────────────────────────
  'prob-bag-change': {
    steps: [
      'Probability = number of counters of that colour ÷ total number of counters.',
      'Adding or removing counters of one colour changes the top and the bottom of the fraction.',
      'If the numbers are unknown, use a letter (or $m$ for one part of a ratio) and write the new probability as a fraction.',
      'Set it equal to the probability given, cross-multiply and solve.',
      'To compare bags, write the fractions with a common denominator (or as decimals) and choose the bigger one.',
    ],
    watch: 'Adding counters changes the total too, not just the number of that colour.',
  },
  'prob-conditional-given': {
    steps: [
      '“Given that” tells you which group you are choosing from: that group’s total goes on the bottom.',
      'From a two-way table, read the number in both groups, then divide by the total of the group you are given.',
      'With percentages of groups, find the share of everyone on each branch by multiplying, or use a total such as 1000.',
      'P(A given B) = P(A and B) ÷ P(B).',
      'For “at least one”, work it out as 1 − P(none) first, then divide.',
    ],
    watch: 'The denominator is the total of the group after “given that”, not everyone.',
  },
  'prob-relative-frequency': {
    steps: [
      'Relative frequency = number of times it happened ÷ total number of trials.',
      'Use it as an estimate of the probability. Expected number = relative frequency × number of new trials.',
      'To decide whether something is fair, compare what happened with what you would expect if it were fair.',
      'More trials give a more reliable estimate, so combine all the results: add the successes and add the trials.',
      'For two independent trials, multiply the probabilities. For “exactly once”, add the two orders.',
    ],
    watch: 'Don’t average two relative frequencies: add the results and the trials.',
  },
  'prob-relative-frequency-graph': {
    steps: [
      'Read the relative frequency from the graph at the number of trials you want.',
      'Number of successes = relative frequency × number of trials.',
      'The best estimate of the probability is the relative frequency after the most trials.',
      'To judge fairness, compare where the graph settles with the probability you would expect if it were fair.',
      'For successes between two points, find the successes at each and subtract. For a target, multiply the target relative frequency by the new total.',
    ],
    watch: 'Find the successes at each point first: don’t multiply the difference in relative frequencies by the trials.',
  },
  'prob-frequency-tree': {
    steps: [
      'Put the total on the left, split it into the groups, then split each group into the outcomes.',
      'The two branches from any point add up to the number before them.',
      'A fraction, ratio or percentage on a branch is of the number just before it.',
      'If two branches are linked (“three times as many”), use a letter and form an equation.',
      'Probability = number on the branch you want ÷ total of the group you are choosing from.',
    ],
    watch: 'Picking from everyone means dividing by the overall total, not one group’s total.',
  },
  'prob-missing-expected': {
    steps: [
      'The probabilities of all the outcomes add up to 1.',
      'Take the known probabilities away from 1 to find what is missing.',
      'If two missing probabilities are linked (one is twice the other), call the smaller one $x$ and solve.',
      'For “A or B”, add their probabilities. For “not A”, work out $1 - P(A)$.',
      'Expected number = probability × number of trials. For two independent goes, multiply the probabilities.',
    ],
    watch: 'Check that all the probabilities add up to exactly 1.',
  },
  'prob-algebra-table': {
    steps: [
      'Probabilities add up to 1: add the expressions, set the total equal to 1 and solve for $x$.',
      'For numbers of counters, add the expressions to get the total, or use the probability given to form an equation.',
      'Substitute $x$ back to find each probability or number.',
      'To turn a probability into a number, multiply by the total. To find the total, divide a number by its probability.',
      'Check the probabilities add up to 1 and every count is a whole number.',
    ],
    watch: '$x$ is not usually the answer: substitute back to find what the question asks for.',
  },
  'prob-two-way-table': {
    steps: [
      'Fill in the numbers you are given first, including any totals.',
      'Look for a row or column with only one gap, and use its total to fill it.',
      'Keep going until every row and column adds up.',
      'Probability = number in the cell you want ÷ total of the group you are choosing from.',
      'For “did not”, subtract from that group’s total.',
    ],
    watch: 'Choose the right denominator: the whole table, or just one row or column.',
  },
  'prob-listing-outcomes': {
    steps: [
      'List the outcomes in a fixed order, so none are missed or repeated: keep the first item the same while you change the second.',
      'Check the count with the product rule: three coins give $2 \\times 2 \\times 2 = 8$ outcomes.',
      'For pairs chosen from a group, A with B is the same pair as B with A: $n$ people make $\\frac{n(n - 1)}{2}$ pairs.',
      'Probability = number of outcomes that fit ÷ total number of equally likely outcomes.',
      'For “at least one” over several goes, use $1 - P(\\text{none})$, and try values until it passes the target.',
    ],
    watch: 'The outcomes must be equally likely: 0, 1, 2 and 3 heads are not.',
  },
  'prob-sample-space': {
    steps: [
      'Draw a grid with one spinner along the top and the other down the side, and fill in each total (or product).',
      'The number of outcomes is the number of sections on one × the number on the other.',
      'Probability = number of cells that fit ÷ total number of cells.',
      'To decide whether a game is fair, compare each player’s probability of winning.',
      'Expected wins = probability × number of games. Expected profit = money taken − prizes paid out.',
      'For “given that”, count only the cells in that group. For two games, multiply, and count both orders for “exactly one”.',
    ],
    watch: 'Multiply to count the outcomes, don’t add: 4 and 6 sections give 24 outcomes.',
  },
  'prob-three-events': {
    steps: [
      'For independent events, multiply the probabilities along the path.',
      'The probability that something does not happen is 1 minus the probability that it does.',
      'For all three, or none, multiply three probabilities.',
      '“At least one” = 1 − P(none).',
      'For exactly one or exactly two, list every order (such as YYN, YNY, NYY), work out each and add. “At least two” = exactly two + all three.',
      'If you know P(all three) and the chance is the same each time, take the cube root to find it.',
    ],
    watch: 'Multiply for “and”, never add: adding can give more than 1.',
  },
  'prob-tree-dependent': {
    steps: [
      'Draw the first stage, then the second stage on each branch with its own probabilities.',
      'Each pair of branches adds up to 1.',
      'Multiply along a path for “A and then B”.',
      'For the overall probability of B, add the paths that end in B.',
      'For “given that B”, divide that path’s probability by P(B). For a missing branch, use a letter and solve.',
      'For an estimate, multiply P(B) by the number of days. For exactly one of two days, use $2 \\times P(B) \\times (1 - P(B))$.',
    ],
    watch: 'The second-stage probabilities depend on which first branch you are on.',
  },
  'prob-tree-reverse': {
    steps: [
      'Use a letter for the unknown number of counters (or probability) and write each branch in terms of it.',
      'Multiply along the paths that match the event given, and add them if there is more than one.',
      'Set the expression equal to the probability given.',
      'Cross-multiply and solve. If it becomes a quadratic, rearrange to $= 0$ and factorise; if a probability is squared, square root it.',
      'Reject answers that are not whole numbers of counters (or not between 0 and 1), then answer the question asked.',
    ],
    watch: 'Without replacement, the second fraction has one fewer on the top and on the bottom.',
  },
  'prob-venn-diagram': {
    steps: [
      'Fill in the middle (in both) first, then the parts of each circle that are in one set only.',
      'Put the rest outside both circles: all the regions add up to the total.',
      'If a region is unknown, use a letter and form an equation from the total.',
      'Probability = number in the region ÷ total. $A \\cup B$ is everything in either circle, $A \\cap B$ is the middle, $A\'$ is everything outside $A$.',
      'For “given that”, divide by the total of the group you are choosing from.',
    ],
    watch: 'A set’s total includes the middle, so subtract the middle to get the “only” part.',
  },
  'prob-venn-three-sets': {
    steps: [
      'Start in the middle with the number in all three sets.',
      'Fill in each “two sets only” region: the pair total minus the middle.',
      'Fill in each “one set only” region: the set total minus the three inner regions in that circle.',
      'Use the overall total to find the number outside all the circles. If the middle is unknown, use a letter and form an equation.',
      'Add the regions you need and divide by the right total; for “given that”, use only that set’s total.',
    ],
    watch: 'A pair total already includes the middle region, so take it away.',
  },
  'prob-venn-algebra': {
    steps: [
      'Add the regions to get the total (or 1 for probabilities), set it equal and solve for $x$.',
      '$A \\cap B$ is the middle, $A \\cup B$ is everything in either circle, and $A\'$ means not in $A$.',
      'Probability = number in the region ÷ total. If a probability is given, form an equation and cross-multiply.',
      '$A$ and $B$ are independent if $P(A \\cap B) = P(A) \\times P(B)$: work out both and compare.',
      'For independent events with an unknown, let $P(B) = p$ and use $P(A \\cup B) = P(A) + P(B) - P(A)P(B)$.',
    ],
    watch: 'Everything in $A$ includes the middle, not just the “$A$ only” region.',
  },

  // ── Ratio & Proportion ───────────────────────────────────────────────
  'ratio-density': {
    steps: [
      'Density = mass ÷ volume, so mass = density × volume and volume = mass ÷ density.',
      'Work out the volume from the shape first: a cuboid is $l \\times w \\times h$, a cylinder is $\\pi r^2 h$ (halve the diameter).',
      'Make the units match: change kg to g (× 1000) to get g/cm³.',
      'For solids melted together, density = total mass ÷ total volume.',
      'To identify a metal, work out its density and pick the closest value in the table. For a hollow pipe, subtract the inner cylinder.',
    ],
    watch: 'Don’t average the densities: use total mass ÷ total volume.',
  },
  'ratio-exchange-rates': {
    steps: [
      'Write the rate as 1 unit = so much of the other. Multiply to go from the first to the second; divide to go back.',
      'Check the direction: you should get more of the currency that is worth less.',
      'To compare prices, change everything into the same currency and the same units, such as price per litre.',
      'Take off any commission or fee as the question says, then compare what you actually get.',
      'To work backwards from the amount received, divide by the rate, and by the percentage left after commission.',
    ],
    watch: 'If £1 = €1.15, pounds to euros is × 1.15 and euros to pounds is ÷ 1.15.',
  },
  'ratio-proportion': {
    steps: [
      'Write the relationship with a constant $k$: direct is $y = kx$, inverse is $y = \\frac{k}{x}$, with a power or root of $x$ if stated.',
      'Substitute the pair of values you are given to find $k$.',
      'Write the formula using that value of $k$.',
      'Substitute the new value to find the unknown. To work backwards, rearrange and undo any power or root.',
      'For two linked proportions, find each formula in turn, then feed the result of one into the other.',
    ],
    watch: '“Inversely proportional to the square of $y$” means $P = \\frac{k}{y^2}$.',
  },
  'ratio-inverse-work': {
    steps: [
      'Check it is inverse proportion: more workers means less time.',
      'Find the total amount of work: number of workers × time (for example, worker-hours).',
      'Divide the total work by the new number of workers to get the time, or by the time allowed to get the number of workers.',
      'For part of a job, take that fraction of the work. If workers join part-way, subtract the work already done and share the rest.',
      'Round the number of workers up so the job is finished in time, and give times in hours and minutes.',
      'If workers work at different rates, find the fraction of the job each does per hour and add them.',
    ],
    watch: 'Ask whether your answer should be bigger or smaller: more workers, less time.',
  },
  'ratio-recipes': {
    steps: [
      'Find the scale factor: the number you want ÷ the number the recipe makes.',
      'Multiply every ingredient by the same scale factor, keeping the units.',
      'To check whether there is enough, compare each scaled amount with what is available, and name any ingredient that is short.',
      'For the greatest number you can make, find how many batches each ingredient allows: the smallest one limits you.',
      'For a ratio of two ingredients, simplify by the HCF and use it to scale from a known amount. Round packs (such as blocks of butter) up.',
    ],
    watch: 'Scale every ingredient by the same factor, and compare each one separately.',
  },
  'ratio-percentage-change-area': {
    steps: [
      'Turn each percentage change into a multiplier: an increase of $r\\%$ is $1 + \\frac{r}{100}$, a decrease is $1 - \\frac{r}{100}$.',
      'Area = length × width (or money taken = price × number sold), so multiply the two multipliers.',
      'Turn the combined multiplier back into a percentage change: above 1 is an increase, below 1 is a decrease.',
      'For a square, both sides change, so square the multiplier.',
      'To keep the product the same, the other multiplier is 1 ÷ the first. For a target change, divide the target multiplier by the known one.',
    ],
    watch: 'Don’t add the percentages: up 20% and down 35% is not down 15%.',
  },
  'ratio-linked': {
    steps: [
      'Find the quantity that appears in both ratios.',
      'Make its numbers the same in both (use the LCM), scaling each ratio, then join them into one three-part ratio.',
      'Add the parts, and use the total (or a difference in parts) to find one part.',
      'Multiply to find each amount, and check against one of the original ratios.',
      'If amounts change afterwards, use $x$ for one part, apply the change and write the new ratio as an equation.',
    ],
    watch: 'You can’t join two ratios until the shared quantity has the same number in both.',
  },
  'ratio-parts': {
    steps: [
      'Add the numbers in the ratio, then find one part: total ÷ number of parts.',
      'Multiply to find the amount in each group.',
      'Take each fraction or percentage of the group it belongs to, not of everything.',
      'For “the rest”, subtract from that group, or use 100% minus the other percentages.',
      'If amounts change, use $x$ for one part, apply the change to each group and write the new ratio as an equation. Solve, then substitute back.',
    ],
    watch: 'When a fraction and a percentage are both “of the cars”, take both from the same number.',
  },
  'ratio-difference': {
    steps: [
      'Find the difference in parts: subtract the two numbers in the ratio.',
      'Divide the actual difference by the difference in parts to find one part.',
      'Multiply one part by each person’s number of parts, or by the total number of parts.',
      'If one person gives the other an amount and they end up equal, the gap was twice the amount given.',
      'If a gift changes the ratio, work out the shares, move the gift across and simplify, or use $x$ for one part and solve.',
    ],
    watch: 'Divide the difference by the difference in parts, not by the total number of parts.',
  },
  'ratio-three-part': {
    steps: [
      'Find how many parts separate the largest and smallest shares, and divide the difference by it to find one part.',
      'Add all the parts and multiply by one part to get the total.',
      'Multiply one part by each person’s number of parts to find their share.',
      'If you are told “twice as much as”, give the smallest share 1 part and build the ratio from there.',
      'If the shares change afterwards, use $x$ for one part and form an equation from the new information.',
    ],
    watch: 'The difference matches the gap in parts, not all the parts.',
  },
  'ratio-one-to-n': {
    steps: [
      'To write $a : b$ in the form $1 : n$, divide both numbers by $a$. $n$ can be a decimal.',
      'Keep the order the question asks for.',
      'If you are given part : total, subtract to find the other part first. For a scale, put both lengths in the same units first.',
      'Compare the values of $n$: for a drink, a smaller $n$ is stronger; for a model, a smaller $n$ means a bigger model.',
      'To combine groups or mixtures, find the actual amounts, add them, then write the new ratio as $1 : n$. With an unknown, use $x$ and $nx$.',
    ],
    watch: 'You can’t average two $1 : n$ ratios: add the actual amounts.',
  },

  // ── Statistics ───────────────────────────────────────────────────────
  'stats-frequency-table': {
    steps: [
      'The mode is the value with the highest frequency.',
      'For the median, find the middle position, $(n + 1) \\div 2$, where $n$ is the total frequency, then count down the frequencies to reach it.',
      'For the mean, multiply each value by its frequency, add these up, then divide by the total frequency.',
      'For a missing frequency, write the total and the number of values using $x$, set total ÷ number equal to the mean, and solve.',
      'With two unknowns, use the total frequency and the mean to make two equations, and solve them simultaneously.',
    ],
    watch: 'Divide by the total frequency, not by the number of rows.',
  },
  'stats-median-range': {
    steps: [
      'Write the numbers in order, with the unknowns in their places.',
      'Range = largest − smallest: use it to find a missing end value.',
      'The median is the middle value. With an even number of values, it is halfway between the middle two.',
      'The mode is the most common value, so it appears at least twice.',
      'Total = mean × how many: use it to find the value still missing. Check every condition at the end.',
    ],
    watch: 'Put the values in order before you find the median.',
  },
  'stats-mean-missing': {
    steps: [
      'Total = mean × number of values.',
      'Add up the values you know, plus any written with letters, and set this equal to the total.',
      'Solve the equation. If it is a quadratic, rearrange to $= 0$ and reject solutions that don’t fit, such as negative numbers.',
      'For the mean of the rest of a group, find the total of the whole and of the part, subtract, and divide by how many are left.',
      'Check that the values now add up to the total.',
    ],
    watch: 'Count the unknown value too when you work out how many numbers there are.',
  },
  'stats-pie-chart': {
    steps: [
      'The whole pie is $360°$, so each person is worth $360° \\div$ the total.',
      'Angle of a sector = frequency × degrees per person.',
      'To find a frequency from an angle, divide by the degrees per person, or use a sector you know to see what one degree stands for.',
      'A missing angle is $360°$ minus the others. Share it in a ratio if needed.',
      'To compare two pie charts with different totals, work out and compare the numbers of people, not the angles.',
    ],
    watch: 'A bigger angle doesn’t mean more people when the totals are different.',
  },
  'stats-stem-leaf': {
    steps: [
      'Read each value using the key: the stem is usually the tens and the leaf the units.',
      'Count the values. The median is at position $(n + 1) \\div 2$.',
      'Range = largest − smallest. The quartiles are at positions $(n + 1) \\div 4$ and $3(n + 1) \\div 4$; IQR = upper quartile − lower quartile.',
      'To draw one, write each stem once down the side, add each leaf, put each row in order and give a key.',
      'To compare groups, compare an average (the median) and a spread (range or IQR), in context.',
    ],
    watch: 'Don’t forget the stem: a leaf of 4 on the stem 3 is 34, not 4.',
  },
  'stats-iqr-compare': {
    steps: [
      'Put each list in order.',
      'The median is at position $(n + 1) \\div 2$; the quartiles are at $(n + 1) \\div 4$ and $3(n + 1) \\div 4$.',
      'IQR = upper quartile − lower quartile.',
      'Compare the medians to say which is higher on average, and the IQRs to say which is more consistent (a smaller IQR).',
      'Write each comparison in context, quoting the numbers.',
    ],
    watch: 'The IQR uses the quartiles, not the largest and smallest values.',
  },
  'stats-cumulative-frequency': {
    steps: [
      'The total frequency is the top of the cumulative frequency graph.',
      'Median: go across from half the total to the curve, then down to read the value.',
      'Quartiles: go across from a quarter and three quarters of the total. IQR = upper quartile − lower quartile.',
      'For “more than a value”, go up from the value to the curve, read across, and subtract from the total. Change to a percentage if asked.',
      'To compare, use the medians for the average and the IQRs for the spread (a smaller IQR is more consistent), in context.',
    ],
    watch: 'The graph gives “less than or equal to”: for “more than”, subtract the reading from the total.',
  },
  'stats-grouped-mean': {
    steps: [
      'The modal class is the class with the highest frequency.',
      'Find the midpoint of each class: halfway between its ends.',
      'Multiply each midpoint by its frequency and add these up.',
      'Divide by the total frequency to get an estimate of the mean.',
      'For the class containing the median, use running totals to find the middle position. For missing frequencies, form equations from the total and the mean.',
      'For a value inside a class, assume the values are spread evenly through it.',
    ],
    watch: 'Use the midpoints, not the ends of the classes, and divide by the total frequency, not the number of classes.',
  },
  'stats-grouped-limits': {
    steps: [
      'Grouped data only tells you which class each value is in, not the exact values.',
      'For the class containing the median, find the middle position and add the frequencies until you reach it.',
      'Greatest possible range = top of the highest class used − bottom of the lowest class used.',
      'For the least possible total or mean, put every value at the bottom of its class; for the greatest, put every value at the top.',
      'A mean worked out from midpoints is only an estimate, because the exact values are not known.',
    ],
    watch: 'The median class is not always the middle row of the table: count the frequencies.',
  },
  'stats-histogram-draw': {
    steps: [
      'Class width = upper end − lower end of the class.',
      'Frequency density = frequency ÷ class width: this is the height of the bar.',
      'Frequency = frequency density × class width: the area of the bar.',
      'Draw the bars with no gaps, each as wide as its class.',
      'If the vertical axis has no scale, use a bar whose frequency you know to work out its frequency density, then use that scale for the rest.',
    ],
    watch: 'The height of a bar is the frequency density, not the frequency.',
  },
  'stats-histogram-estimates': {
    steps: [
      'The frequency in each bar = frequency density × class width.',
      'For part of a class, assume the values are spread evenly: frequency density × the width of the part you need.',
      'Add the parts and any whole bars in between.',
      'For the median, find which class the $\\frac{n}{2}$th value is in, count how many come before it, and go that many more values into the class.',
      'For the IQR, find the quartiles the same way at $\\frac{n}{4}$ and $\\frac{3n}{4}$, then subtract.',
    ],
    watch: 'Frequency is the area of the bar, not its height.',
  },
  'stats-capture-recapture': {
    steps: [
      'Write the fraction of the second sample that is tagged: number tagged ÷ number caught.',
      'Assume this is the same as the fraction of the whole population that is tagged: number tagged at first ÷ $N$.',
      'Solve: $N$ = number tagged at first × size of the second sample ÷ number tagged in it.',
      'The assumptions: the population doesn’t change, and the tagged animals mix in and are just as likely to be caught.',
      'A bigger second sample gives a more reliable estimate. If tags are lost, fewer are seen and the estimate is too big.',
    ],
    watch: 'Check the fraction is the right way up: $N$ should be bigger than both samples.',
  },
  'stats-sampling': {
    steps: [
      'In a random sample everyone has the same chance of being chosen, so it is not biased.',
      'To scale up, find the fraction of the sample with that answer, then multiply by the size of the population.',
      'In a stratified sample, each group is sampled in proportion to its size: group size ÷ population × sample size.',
      'Working backwards, use the same fraction to find the sample size from the number taken from one group, or use a letter.',
      'Round to whole numbers, and check the groups add up to the sample size.',
    ],
    watch: 'A sample only gives an estimate for the whole population.',
  },
  'stats-time-series': {
    steps: [
      'Check the scale on the vertical axis first: here each small square is 5.',
      'To read a value, go up from the time to the point, then across to the axis.',
      'The biggest rise is the steepest line going up between two points next to each other.',
      'Mean = total of all the values ÷ how many there are.',
      'For a missing value, total = mean × number of values; take away the values you can read.',
    ],
    watch: 'Read the scale carefully: a small square is often not 1.',
  },
  'stats-scatter-reading': {
    steps: [
      'Check the scale on each axis, then read both values for each point.',
      'For “more than” on both axes, count only the points to the right of one value and above the other.',
      'Points above the diagonal line $y = x$ scored more on the vertical axis than on the horizontal one.',
      'To test a claim about everyone past a value, check every one of those points: one exception proves it wrong.',
      'For the mean point, average the $x$-values and the $y$-values. For a missing value from a new mean, use total = mean × number.',
    ],
    watch: 'One point that doesn’t fit is enough to show a claim about everyone is wrong.',
  },
  'stats-scatter-graph': {
    steps: [
      'Describe the correlation: positive (both go up), negative (one goes up as the other goes down) or none.',
      'An outlier is a point far away from the pattern of the others.',
      'To estimate, go from the value on one axis to the line of best fit, then read across or down to the other axis.',
      'An estimate outside the range of the data may not be reliable, because the pattern may not continue.',
      'Gradient = change in $y$ ÷ change in $x$: the rate of change in context. Find the intercept by substituting a point on the line.',
    ],
    watch: 'Correlation does not show that one thing causes the other.',
  },
  'stats-box-plots': {
    steps: [
      'Read the five values: the least value, the lower quartile (left of the box), the median (line in the box), the upper quartile (right of the box) and the greatest value.',
      'IQR = upper quartile − lower quartile, the width of the box. Range = greatest − least.',
      'Each whisker and each half of the box holds about a quarter of the data: count the quarters past a value and take that fraction of the total.',
      'To draw one, mark the five values on the scale, draw the box from the lower to the upper quartile with a line at the median, then add the whiskers.',
      'To compare, use the medians (average) and the IQRs or ranges (spread), in context. With different group sizes, turn quarters into numbers first.',
    ],
    watch: 'The median is the line inside the box, which need not be in the middle of the box.',
  },
  'stats-frequency-polygon': {
    steps: [
      'Plot each frequency above the midpoint of its class.',
      'Join the points in order with straight lines; don’t join the last point back to the first.',
      'The modal class is the class with the highest frequency.',
      'To estimate the mean, multiply each midpoint by its frequency, add them, and divide by the total frequency.',
      'To compare groups of different sizes, use proportions or percentages, not counts. For part of a class, assume the values are spread evenly.',
    ],
    watch: 'Points go at the midpoints of the classes, not at their ends.',
  },

  'stats-bar-charts': {
    steps: [
      'In a pictogram, use the key: multiply the number of symbols by what one symbol represents. A part of a symbol is that fraction of it.',
      'If the key is missing, divide the total by the number of symbols.',
      'Read a bar from the top of the bar across to the scale. In a composite bar chart, a section is the top reading minus the bottom reading.',
      'A missing value is the total minus all the others.',
      'Fraction or percentage = part ÷ total. To compare groups of different sizes, compare fractions or percentages, not counts.',
    ],
    watch: 'Check what the total is: one bar, one group, or everyone.',
  },
};
