let current = "";
let operation = null;
let firstOperand = null;

const display = document.getElementById("display");
const catImg = document.getElementById("cat-img");
const catButton = document.getElementById("cat-button");

function appendNumber(number) {
  if (display.value.length >= 12) return; // limit znaków
  current += number;
  display.value = current;
}

function setOperation(op) {
  if (current === "") return;
  if (firstOperand !== null) calculate();
  operation = op;
  firstOperand = parseFloat(current);
  current = "";
}

function calculate() {
  if (operation === null || current === "") return;
  const secondOperand = parseFloat(current);
  let result;

  switch (operation) {
    case "+":
      result = firstOperand + secondOperand;
      break;
    case "-":
      result = firstOperand - secondOperand;
      break;
    case "*":
      result = firstOperand * secondOperand;
      break;
    case "/":
      if (secondOperand === 0) {
        alert("Nie dziel przez 0!");
        clearDisplay();
        return;
      }
      result = firstOperand / secondOperand;
      break;
    default:
      return;
  }

  display.value = result;
  current = result.toString();
  firstOperand = null;
  operation = null;
}

function clearDisplay() {
  current = "";
  operation = null;
  firstOperand = null;
  display.value = "";
}

function toggleCat() {
  if (catImg.style.display === "none" || catImg.style.display === "") {
    catImg.style.display = "block";
    catButton.textContent = "🙀";
  } else {
    catImg.style.display = "none";
    catButton.textContent = "🐱";
  }
}
