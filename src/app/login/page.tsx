export default function LoginPage() {
  return (
    <div>
        <h1>Click below to login to your BigCommerce Account</h1>    
        <a
          href={`https://store-${process.env.BIGCOMMERCE_STORE_HASH}.mybigcommerce.com/login.php?redirect_to=/account`}
          className="hover:cursor-pointer"
        >
          Log in
        </a>
    </div>
  );
}