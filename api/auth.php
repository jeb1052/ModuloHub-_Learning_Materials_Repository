<?php
declare(strict_types=1);

require_once __DIR__.'/_db.php';
require_once __DIR__.'/_auth.php';
require_once __DIR__.'/_rules.php';

header('Content-Type: application/json; charset=utf-8');
startSession();

$method=$_SERVER['REQUEST_METHOD'];

if($method==='POST'){
    $in=getJsonInput();
    
    requireFields($in,['email','password']);
    $login=trim((string)$in['email']);$password=(string)$in['password'];if($login===''||$password==='')sendJson(['success'=>false,'message'=>'Enter your email or student ID and password.'],400);try{$s=getDB()->prepare('SELECT user_id,name,email,password_hash,role,student_number FROM users WHERE email=? OR (role=\'student\' AND student_number=?) LIMIT 1');$s->execute([$login,$login]);$u=$s->fetch();if(!$u||!password_verify($password,$u['password_hash']))sendJson(['success'=>false,'message'=>'Incorrect email or password.'],401);session_regenerate_id(true);$_SESSION['user']=['user_id'=>(int)$u['user_id'],'name'=>$u['name'],'email'=>$u['email'],'role'=>$u['role'],'student_number'=>$u['student_number']];sendJson(['success'=>true,'message'=>'Login successful.','user'=>$_SESSION['user']]);}
    
        catch (Throwable $e) {
        error_log('ModuloHub Login Error: ' . $e->getMessage());

        sendJson([
            'success' => false,
            'message' => 'Login failed because of a server errorr.'
        ], 500);}
        }

if($method==='GET'){$u=getCurrentUser();if(!$u)sendJson(['success'=>false,'message'=>'Not logged in.'],401);sendJson(['success'=>true,'user'=>$u]);}
if($method==='DELETE'){requireLogin();$_SESSION=[];if(ini_get('session.use_cookies')){$p=session_get_cookie_params();setcookie(session_name(),'',time()-42000,$p['path'],$p['domain'],$p['secure'],$p['httponly']);}session_destroy();sendJson(['success'=>true,'message'=>'Logged out.']);}
header('Allow: GET, POST, DELETE');sendJson(['success'=>false,'message'=>'Method not allowed.'],405);
