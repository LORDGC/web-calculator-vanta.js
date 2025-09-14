class Calculator {
  constructor(updateDisplay) {
    if (typeof updateDisplay !== 'function') {
      throw new Error('Calculator requires an updateDisplay callback');
    }
    this.updateDisplay = updateDisplay;
    this.resetState();
    this.memory = 0;
  }
  resetState() {
    this.current = '0';
    this.expression = '';
    this.waitingForOperand = false;
    this.lastAnswer = null;
    this.updateDisplay(this.current);
  }
  _isOperator(ch) { return ['+','-','*','/','^'].includes(ch); }
  inputDigit(d){
    if(!/^[0-9]$/.test(d)) return;
    if(this.waitingForOperand){ this.current = d; this.waitingForOperand = false; }
    else { this.current = (this.current === '0') ? d : this.current + d; }
    this.updateDisplay(this.current);
  }
  inputDot(){
    if(this.waitingForOperand){ this.current = '0.'; this.waitingForOperand = false; this.updateDisplay(this.current); return; }
    if(!this.current.includes('.')){ this.current += '.'; this.updateDisplay(this.current); }
  }
  inputOperator(op){
    if(!this._isOperator(op)) return;
    if(!this.waitingForOperand){
      if(this.expression === '' && this.current !== '') this.expression = this.current;
      else {
        if(this.expression.length>0 && this._isOperator(this.expression.slice(-1))){ this.expression = this.expression.slice(0,-1)+op; this.waitingForOperand = true; this.current = op; this.updateDisplay(op); return; }
        else this.expression += this.current;
      }
    } else {
      if(this.expression.length>0 && this._isOperator(this.expression.slice(-1))){ this.expression = this.expression.slice(0,-1)+op; this.current = op; this.updateDisplay(op); return; }
    }
    this.expression += op;
    this.waitingForOperand = true;
    this.current = op;
    this.updateDisplay(op);
  }
  parenthesesOpen(){
    if(!this.waitingForOperand && this.current !== '0'){ this.expression += this.current + '*('; }
    else { this.expression += '('; }
    this.waitingForOperand = true;
    this.current = '(';
    this.updateDisplay('(');
  }
  parenthesesClose(){
    if(!this.waitingForOperand) this.expression += this.current + ')';
    else this.expression += ')';
    this.waitingForOperand = true;
    this.current = ')';
    this.updateDisplay(')');
  }
  toggleSign(){
    if(this.current === '' || this.waitingForOperand){ this.current = '-0'; this.waitingForOperand = false; this.updateDisplay(this.current); return; }
    this.current = this.current.startsWith('-') ? this.current.slice(1) : '-' + this.current;
    this.updateDisplay(this.current);
  }
  percent(){
    let value = parseFloat(this.current||'0');
    if(isNaN(value)) return;
    value = value / 100;
    this.current = String(value);
    this.updateDisplay(this.current);
  }
  clearAll(){ this.resetState(); this.expression = ''; this.lastAnswer = null; }
  clearEntry(){ this.current = '0'; this.updateDisplay(this.current); }
  backspace(){ if(this.waitingForOperand || this.current.length<=1) this.current='0'; else this.current = this.current.slice(0,-1); this.updateDisplay(this.current); }
  memorySave(){ this.memory = parseFloat(this.current) || 0; }
  memoryRecall(){ this.current = String(this.memory); this.updateDisplay(this.current); this.waitingForOperand = false; }
  memoryClear(){ this.memory = 0; }
  memoryAdd(){ this.memory += parseFloat(this.current) || 0; }
  memorySubtract(){ this.memory -= parseFloat(this.current) || 0; }
  pressEquals(){
    try{
      let expr = this.expression;
      if(!this.waitingForOperand) expr += this.current;
      else if(expr.length>0 && this._isOperator(expr.slice(-1))) expr = expr.slice(0,-1);
      if(expr.trim() === '') return;
      const value = this._evaluateExpression(expr);
      this.lastAnswer = value;
      this.current = String(value);
      this.expression = '';
      this.waitingForOperand = true;
      this.updateDisplay(this.current);
    }catch(e){
      this.current = 'Error';
      this.updateDisplay(this.current);
      this.expression = '';
      this.waitingForOperand = true;
    }
  }
  _evaluateExpression(infix){
    const tokens = this._tokenize(infix);
    const rpn = this._toRPN(tokens);
    const result = this._evalRPN(rpn);
    return result;
  }
  _tokenize(s){
    const tokens = []; let i=0, n=s.length;
    while(i<n){
      const ch=s[i];
      if(ch===' '){ i++; continue; }
      if(ch==='('||ch===')'){ tokens.push(ch); i++; continue; }
      if(this._isOperator(ch)){
        if(ch==='-'){
          const prev = tokens.length ? tokens[tokens.length-1] : null;
          if(prev===null || prev==='(' || this._isOperator(prev)){
            let j=i+1, num='-'; let dotCount=0;
            while(j<n && /[0-9\.]/.test(s[j])){ if(s[j]==='.') dotCount++; num+=s[j]; j++; }
            i=j; tokens.push(num); continue;
          }
        }
        tokens.push(ch); i++; continue;
      }
      if(/[0-9\.]/.test(ch)){
        let j=i, num='', dotCount=0;
        while(j<n && /[0-9\.]/.test(s[j])){ if(s[j]==='.') dotCount++; if(dotCount>1) throw new Error('Invalid number'); num+=s[j]; j++; }
        tokens.push(num); i=j; continue;
      }
      throw new Error('Unknown token: '+ch);
    }
    return tokens;
  }
  _toRPN(tokens){
    const out=[]; const ops=[];
    const precedence = { '+':2, '-':2, '*':3, '/':3, '^':4 };
    const rightAssoc = { '^': true };
    for(const token of tokens){
      if(!isNaN(parseFloat(token))) out.push(token);
      else if(this._isOperator(token)){
        while(ops.length>0 && this._isOperator(ops[ops.length-1])){
          const top=ops[ops.length-1];
          if((rightAssoc[token] && precedence[token]<precedence[top]) || (!rightAssoc[token] && precedence[token]<=precedence[top])){
            out.push(ops.pop()); continue;
          }
          break;
        }
        ops.push(token);
      } else if(token==='(') ops.push(token);
      else if(token===')'){ while(ops.length>0 && ops[ops.length-1] !== '(') out.push(ops.pop()); if(ops.length===0) throw new Error('Mismatched parentheses'); ops.pop(); }
      else throw new Error('Unknown token in RPN conversion: '+token);
    }
    while(ops.length>0){ const top=ops.pop(); if(top==='('||top===')') throw new Error('Mismatched parentheses'); out.push(top); }
    return out;
  }
  _evalRPN(rpn){
    const stack=[];
    for(const token of rpn){
      if(!isNaN(parseFloat(token))) stack.push(parseFloat(token));
      else if(this._isOperator(token)){
        const b=stack.pop(); const a=stack.pop(); if(a===undefined||b===undefined) throw new Error('Invalid expression');
        let res=0;
        switch(token){ case '+': res=a+b; break; case '-': res=a-b; break; case '*': res=a*b; break; case '/': if(b===0) throw new Error('Division by zero'); res=a/b; break; case '^': res=Math.pow(a,b); break; default: throw new Error('Unknown operator: '+token); }
        stack.push(res);
      } else throw new Error('Unknown token during RPN evaluation: '+token);
    }
    if(stack.length !== 1) throw new Error('Invalid expression');
    const result = stack[0];
    return Math.round((result + Number.EPSILON) * 1e12) / 1e12;
  }
  handleKey(e){
    const key = e.key;
    if((/^[0-9]$/).test(key)){ this.inputDigit(key); e.preventDefault(); return; }
    if(key === '.') { this.inputDot(); e.preventDefault(); return; }
    if(key === '+' || key === '-' || key === '*' || key === '/' || key === '^') { this.inputOperator(key); e.preventDefault(); return; }
    if(key === 'Enter' || key === '=') { this.pressEquals(); e.preventDefault(); return; }
    if(key === 'Backspace') { this.backspace(); e.preventDefault(); return; }
    if(key === 'Escape') { this.clearAll(); e.preventDefault(); return; }
    if(key === '%') { this.percent(); e.preventDefault(); return; }
    if(key === '(') { this.parenthesesOpen(); e.preventDefault(); return; }
    if(key === ')') { this.parenthesesClose(); e.preventDefault(); return; }
  }
}
window.Calculator = Calculator;
