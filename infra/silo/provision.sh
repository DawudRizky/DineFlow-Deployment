#!/bin/sh
set -eu
export MC_CONFIG_DIR=/tmp/mcli
bucket=${S3_PUBLIC_BUCKET:?}
case "$bucket" in ''|*[!a-z0-9-]*) echo 'Invalid bucket name' >&2; exit 1;; esac
[ "${#bucket}" -ge 3 ] && [ "${#bucket}" -le 63 ]
[ "$SILO_ROOT_USER" != "$S3_ACCESS_KEY_ID" ] || { echo 'Use a separate app account' >&2; exit 1; }
mcli alias set setup http://silo:9000 "$SILO_ROOT_USER" "$SILO_ROOT_PASSWORD" >/dev/null
mcli mb --ignore-existing "setup/$bucket" >/dev/null
mcli anonymous set none "setup/$bucket" >/dev/null
cat > /tmp/app-policy.json <<EOF
{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["s3:GetBucketLocation","s3:ListBucket"],"Resource":["arn:aws:s3:::$bucket"]},{"Effect":"Allow","Action":["s3:GetObject","s3:PutObject"],"Resource":["arn:aws:s3:::$bucket/*"]}]}
EOF
mcli admin user add setup "$S3_ACCESS_KEY_ID" "$S3_SECRET_ACCESS_KEY" >/dev/null
mcli admin policy create setup flowbase-public-app /tmp/app-policy.json >/dev/null
mcli admin policy attach setup flowbase-public-app --user "$S3_ACCESS_KEY_ID" >/dev/null
echo 'Silo private public-assets bucket and scoped app account initialized'
