/* Generic public examples; no user documents or research formulas. */
(function(root,factory){const cases=factory();if(typeof module==='object'&&module.exports)module.exports=cases;if(root)root.YsMathCorpus=cases;}(typeof window==='object'?window:null,function(){
  'use strict';
  const cases=[],add=(id,tex,category,error)=>cases.push({id:id,tex:tex,category:category,error:!!error});
  const environments=('align align* alignat alignat* aligned alignedat array Bmatrix bmatrix cases CD eqnarray eqnarray* equation equation* gather gather* gathered matrix multline multline* pmatrix smallmatrix split subarray Vmatrix vmatrix').split(' ');
  environments.forEach(name=>{
    let body=String.raw`1&2\\3&4`,arg='';
    if(/^(align|align\*|aligned|split)$/.test(name))body=String.raw`x&=a\\y&=b`;
    if(/^(alignat|alignat\*|alignedat)$/.test(name)){arg='{2}';body=String.raw`x&=a&\quad y&=b\\z&=c&\quad t&=d`;}
    if(name==='array')arg='{cc}';if(name==='subarray'){arg='{c}';body=String.raw`i>0\\j>0`;}
    if(/^equation/.test(name))body=String.raw`x^2+y^2=1`;
    if(/^eqnarray/.test(name))body=String.raw`x&=&a\\y&=&b`;
    if(/^gather/.test(name)||name==='gathered')body=String.raw`x=a\\y=b`;
    if(/^multline/.test(name))body=String.raw`a+b+c\\+d+e=f`;
    if(name==='cases')body=String.raw`x&x>0\\0&x\le0`;
    if(name==='CD')body=String.raw`A @>f>> B\\ @VgVV @VVhV\\ C @>>k> D`;
    add('environment-'+name,'\\begin{'+name+'}'+arg+body+'\\end{'+name+'}','environment');
  });
  [
    ['arithmetic',String.raw`a+b-c\times d\div e=1`],
    ['scripts',String.raw`x_i^2+a_{n+1}^{m-1}+{}^{14}_{6}\mathrm{C}`],
    ['fractions',String.raw`\frac{a+b}{c-d}+\dfrac{1}{x}+\tfrac{2}{3}`],
    ['binomial',String.raw`\binom{n}{k}+{n\choose k}`],
    ['roots',String.raw`\sqrt{1+x^2}+\sqrt[3]{y}`],
    ['relations',String.raw`a\ne b\le c\ge d\approx e\equiv f\propto g`],
    ['greek',String.raw`\alpha+\beta+\gamma+\Delta+\Omega+\varepsilon`],
    ['sum-product',String.raw`\sum_{i=1}^{n}i+\prod_{j=1}^{m}j`],
    ['integrals',String.raw`\int_0^1 x\,dx+\iint_D f\,dA+\iiint_V g\,dV+\oint_C h\,ds`],
    ['limits',String.raw`\lim_{x\to0}\frac{\sin x}{x}=1`],
    ['derivatives',String.raw`\frac{dy}{dx}+\frac{\partial^2 f}{\partial x\partial y}`],
    ['functions',String.raw`\sin x+\cos x+\tan x+\sinh x+\log x+\ln x+\exp x`],
    ['vectors',String.raw`\vec{v}+\mathbf{x}+\boldsymbol{\alpha}+\hat{n}`],
    ['tensor',String.raw`T_{ij}^{k}\delta_{kl}\epsilon^{lmn}`],
    ['sets',String.raw`A\cup B\cap C\subseteq D,\quad x\in A,\quad y\notin B`],
    ['logic',String.raw`\forall x\;\exists y:\;P(x)\land Q(y)\implies R(x,y)`],
    ['blackboard',String.raw`\mathbb{R}\times\mathbb{C}\subseteq\mathbb{R}^2`],
    ['probability',String.raw`\Pr(A\mid B)=\frac{\Pr(A\cap B)}{\Pr(B)}`],
    ['expectation',String.raw`\mathbb{E}[X]=\sum_x x\Pr(X=x),\quad\operatorname{Var}(X)=\sigma^2`],
    ['optimization',String.raw`\underset{x\in\mathbb{R}^n}{\operatorname{argmin}}\;f(x)\quad\text{s.t.}\;Ax\le b`],
    ['norms',String.raw`\left|x\right|+\left\Vert\mathbf{x}\right\Vert_2+\langle u,v\rangle`],
    ['complex',String.raw`e^{i\pi}+1=0,\quad\overline{z}=a-bi`],
    ['physics',String.raw`\vec{F}=m\vec{a},\quad\nabla\cdot\vec{E}=\frac{\rho}{\varepsilon_0}`],
    ['units',String.raw`g=9.81\,\mathrm{m}\,\mathrm{s}^{-2}`],
    ['braces',String.raw`\underbrace{a+b}_{x}+\overbrace{c+d}^{y}`],
    ['accents',String.raw`\overline{AB}+\underline{x}+\widehat{ABC}+\widetilde{f}`],
    ['over-under',String.raw`\overset{a}{=},\quad\underset{b}{\longrightarrow}`],
    ['fonts',String.raw`\mathrm{abc}+\mathit{abc}+\mathsf{abc}+\mathtt{abc}+\mathcal{ABC}+\mathfrak{g}`],
    ['arrows',String.raw`A\xrightarrow{f}B\xleftarrow[g]{h}C`],
    ['text',String.raw`x=1\quad\text{when }y>0`],
    ['chinese-text',String.raw`v=\frac{s}{t}\quad\text{速度与时间}`],
    ['unicode-symbols',String.raw`α+β=γ,\quad θ_i\in\mathbb{R}`],
    ['escaped',String.raw`\text{cost \$5, rate 10\%, A\&B}`],
    ['spacing',String.raw`a\,b\;c\quad d\qquad e\!f`],
    ['phantom',String.raw`x+\phantom{abc}+y`],
    ['color',String.raw`\color{blue}{x}+\textcolor{red}{y}`],
    ['cancel',String.raw`\cancel{x}+\bcancel{y}+\xcancel{z}`],
    ['box',String.raw`\boxed{x=1}+\bbox[2px,border:1px solid blue]{y}`],
    ['enclose',String.raw`\enclose{circle}{x}+\enclose{box}{y}`],
    ['extended-arrow',String.raw`A\xlongequal{f}B`],
    ['chem-water',String.raw`\ce{H2O}`],
    ['chem-reaction',String.raw`\ce{2H2 + O2 -> 2H2O}`],
    ['chem-ion',String.raw`\ce{SO4^2- + Ba^2+ -> BaSO4 v}`],
    ['chem-isotope',String.raw`\ce{^{14}_6C}`],
    ['macro',String.raw`\newcommand{\coverageSquare}[1]{#1^2}\coverageSquare{x}`],
    ['def',String.raw`\def\coverageAdd#1{#1+1}\coverageAdd{x}`],
    ['custom-environment',String.raw`\newenvironment{coveragearray}{\begin{matrix}}{\end{matrix}}\begin{coveragearray}1&2\end{coveragearray}`],
    ['number-label',String.raw`a=b\tag{C1}\label{coverage-label}`],
    ['reference',String.raw`\eqref{coverage-label}`],
    ['chem-label',String.raw`\ce{H2O}\tag{C2}\label{coverage-chem-label}`],
    ['chem-reference',String.raw`\eqref{coverage-chem-label}`],
    ['comments',String.raw`x_1 + % comment with \] and }
y_2=0`],
    ['deep-nesting',String.raw`\frac{\sqrt{1+\frac{x_i^2}{y_j^3}}}{\left(1+\sum_{k=1}^n a_k\right)^2}`]
  ].forEach(item=>add(item[0],item[1],'expression'));
  add('error-unknown',String.raw`\coverageUnknownCommand{x}`,'diagnostic',true);
  add('error-brace',String.raw`\frac{1}{x`,'diagnostic',true);
  add('error-environment',String.raw`\begin{coverageUnknown}x\end{coverageUnknown}`,'diagnostic',true);
  add('error-right',String.raw`\left(x+1`,'diagnostic',true);
  return cases;
}));
