<script src="script.js"></script>
emailjs.init("B-4q_sWQPxCC9GXgT");

document.getElementById("contactForm").addEventListener("submit", function (e) {
  e.preventDefault();

  emailjs.send(
    "service_x8z81kz",
    "template_0kbrgzh",
    {
      name: document.getElementById("name").value,
      email: document.getElementById("email").value,
      message: document.getElementById("message").value
    }
  )
    .then(() => {
      alert("Email sent!");
    })
    .catch(err => console.log(err));
});