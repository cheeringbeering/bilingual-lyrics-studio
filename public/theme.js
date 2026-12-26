function hintMode() {
  $("hint").textContent =
    "CapCut → " + ($("bg").value === "white" ? "Multiply" : "Screen") + " 100%";
}
$("bg").onchange = () => {
  $("col").value = $("vn").value =
    $("bg").value === "white" ? "#000000" : "#ffffff";
  hintMode();
  persist();
};
hintMode();
