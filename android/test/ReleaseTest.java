package app.naturalshape.treino;

import java.io.*;
import java.security.*;
import java.util.Arrays;

public class ReleaseTest {
    public static void main(String[] args) throws Exception {
        PublicKey key=Release.key(new FileInputStream("android/ui-public.pem"));
        String header=new String(Release.read(new FileInputStream(args[0]),2048),"US-ASCII").trim();
        byte[] data=Release.read(new FileInputStream(args[1]),Release.LIMIT);
        Release r=new Release(key,header);
        r.load(data);
        if(!Arrays.equals(r.files.get("index.html"),Release.read(new FileInputStream("dist/index.html"),100000)))
            throw new AssertionError();
        try {
            new Release(key,header.replaceFirst("NS1 ","NS1 1"));
            throw new AssertionError();
        } catch(SignatureException expected) {}
        data[0]^=1;
        try {
            new Release(key,header).load(data);
            throw new AssertionError();
        } catch(IOException expected) {}
        System.out.println("Verified UI "+r.revision+" ("+r.files.size()+" files), rejected altered manifest and payload");
    }
}
