const express = require("express");
const app = express();
const userModel = require("./models/user");
const postModel = require("./models/post");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const cookieParser = require("cookie-parser");
const user = require("./models/user");
const post = require("./models/post");

app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());


app.get("/", (req, res) => {
  res.render("index");
})

app.post("/register", async (req, res) => {
  let { username, name, age, email, password } = req.body
  let user = await userModel.findOne({ email });
  if (user) return res.status(409).send("User already registered")

  bcrypt.genSalt(10, (err, salt) => {
    bcrypt.hash(password, salt, async (err, hash) => {
      let user = await userModel.create({
        username,
        name,
        age,
        email,
        password:hash
      })
      
      let token = jwt.sign({email:email,userId:user._id},"secret");
      res.cookie("token",token);  
      res.redirect("/");
      
    })
  })

})

app.get("/logout",(req,res)=>{
  res.cookie("token","");
  res.redirect("/login")
})

app.get("/login",(req,res)=>{
  res.render("login");
})

app.post("/login",async(req,res)=>{
  let{email,password}=req.body
  let user = await userModel.findOne({email:email});
  if(!user) return res.status(409).send("something went wrong");

  bcrypt.compare(password, user.password,(err,result)=>{
    if(!result) return res.send("something went wrong");
    else{
      let token = jwt.sign({email:email,userId:user._id},"secret");
      res.cookie("token",token);
      res.redirect("/profile");
    }
      
  })
})

app.get("/profile",isLoggedIn,async(req,res)=>{
  let user = await userModel.findOne({email:req.user.email}).populate("posts");
  res.render("profile",{user});
})

app.post("/post",isLoggedIn ,async(req,res)=>{
  let user = await userModel.findOne({email: req.user.email});
  let post = await postModel.create({
    user: user._id,
    content: req.body.content,
  })

  user.posts.push(post._id);
  await user.save();
  res.redirect("/profile")
})

app.get("/like/:id", isLoggedIn ,async(req,res)=>{
let post = await postModel.findOne({_id: req.params.id}).populate("user");
if(post.likes.indexOf(req.user.userId) === -1){
  post.likes.push(req.user.userId);
}
else{
  post.likes.splice(post.likes.indexOf(req.user.userId),1);
}

await post.save();
res.redirect("/profile");
})

app.get("/edit/:id", isLoggedIn ,async(req,res)=>{
  let post = await postModel.findOne({_id: req.params.id}).populate("user");
  res.render("edit", {post})
})

app.post("/update/:id", isLoggedIn, async(req,res)=>{
  await postModel.findOneAndUpdate({_id:req.params.id},{content:req.body.content});
  res.redirect("/profile");
})



function isLoggedIn(req,res,next){
  if(!req.cookies.token) res.redirect("/login") 
  else{
    let data = jwt.verify(req.cookies.token,"secret");
    req.user = data
    next(); 
  }
}



app.listen(3000);